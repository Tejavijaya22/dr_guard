import json
import os
import math
from datetime import datetime, timezone
from config import Config, BASE_DIR


def load_fl_dp_results():
    if not os.path.exists(Config.FL_DP_RESULTS_PATH):
        return None
    with open(Config.FL_DP_RESULTS_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def run_custom_dp_fedavg_simulation(num_rounds=3, noise_multiplier=0.8, clip_norm=2.0):
    """
    Runs a live FedAvg + DP-SGD experiment on cached APTOS 2019 features (if available)
    across 3 simulated hospital partitions. Never mixes raw images between clients.
    """
    cache_path = os.path.join(BASE_DIR, "ai", "aptos_cache", "aptos_224.npz")
    if not os.path.exists(cache_path):
        return {
            "available": False,
            "error": "APTOS 2019 feature cache not found. Run backend/ai/train_aptos_model.py first.",
        }

    import numpy as np
    import tensorflow as tf
    from sklearn.metrics import accuracy_score, f1_score
    from sklearn.model_selection import train_test_split
    from sklearn.utils.class_weight import compute_class_weight
    from ai.train_aptos_model import compute_rdp_epsilon, CLASS_NAMES

    data = np.load(cache_path)
    X, y = data["X"], data["y"]
    X_train, X_temp, y_train, y_temp = train_test_split(X, y, test_size=0.30, stratify=y, random_state=42)
    _, X_test, _, y_test = train_test_split(X_temp, y_temp, test_size=0.50, stratify=y_temp, random_state=42)

    extractor = tf.keras.Sequential([
        tf.keras.applications.MobileNetV2(input_shape=(224, 224, 3), include_top=False, weights="imagenet"),
        tf.keras.layers.GlobalAveragePooling2D(),
    ])
    F_train = extractor.predict(tf.keras.applications.mobilenet_v2.preprocess_input(X_train.astype(np.float32)), batch_size=64, verbose=0)
    F_test = extractor.predict(tf.keras.applications.mobilenet_v2.preprocess_input(X_test.astype(np.float32)), batch_size=64, verbose=0)

    rng = np.random.default_rng(int(datetime.now().timestamp()) % 10000)
    idx_all = np.arange(len(y_train))
    rng.shuffle(idx_all)
    splits = np.array_split(idx_all, 3)
    client_names = [
        "Hospital 1 (Simulated)",
        "Hospital 2 (Simulated)",
        "Hospital 3 (Simulated)",
    ]
    cw_vec = compute_class_weight("balanced", classes=np.arange(5), y=y_train).astype(np.float32)

    def softmax_logits(Xm, W, b):
        z = Xm @ W + b
        z -= z.max(axis=1, keepdims=True)
        e = np.exp(z)
        return e / np.sum(e, axis=1, keepdims=True)

    def eval_head(Xm, ym, W, b):
        probs = softmax_logits(Xm, W, b)
        preds = np.argmax(probs, axis=1)
        acc = float(accuracy_score(ym, preds))
        mf1 = float(f1_score(ym, preds, average="macro", zero_division=0))
        loss = float(-np.mean(np.log(np.clip(probs[np.arange(len(ym)), ym], 1e-7, 1.0))))
        return acc, mf1, loss

    W_g = np.zeros((F_train.shape[1], 5), dtype=np.float32)
    b_g = np.zeros((5,), dtype=np.float32)
    rounds_out = []
    delta = 1e-5
    total_steps = 0

    for rnd in range(1, int(num_rounds) + 1):
        local_Ws, local_bs, weights = [], [], []
        client_rows = []
        for cname, cidx in zip(client_names, splits):
            Xc, yc = F_train[cidx], y_train[cidx]
            W = W_g.copy()
            b = b_g.copy()
            n = len(yc)
            for _ in range(3):
                perm = rng.permutation(n)
                for start in range(0, n, 32):
                    bi = perm[start : start + 32]
                    Xb, yb = Xc[bi], yc[bi]
                    B = len(yb)
                    probs = softmax_logits(Xb, W, b)
                    oh = np.zeros_like(probs)
                    oh[np.arange(B), yb] = 1.0
                    diff = (probs - oh) * cw_vec[yb][:, None]
                    gW_s = Xb[:, :, None] * diff[:, None, :]
                    gb_s = diff
                    if noise_multiplier > 0 and clip_norm > 0:
                        norms = np.sqrt(np.sum(gW_s ** 2, axis=(1, 2)) + np.sum(gb_s ** 2, axis=1)) + 1e-8
                        factors = np.minimum(1.0, clip_norm / norms)
                        gW_s *= factors[:, None, None]
                        gb_s *= factors[:, None]
                    gW = np.mean(gW_s, axis=0) + 1e-4 * W
                    gb = np.mean(gb_s, axis=0)
                    if noise_multiplier > 0 and clip_norm > 0:
                        std = (noise_multiplier * clip_norm) / B
                        gW += rng.normal(0.0, std, size=gW.shape).astype(np.float32)
                        gb += rng.normal(0.0, std, size=gb.shape).astype(np.float32)
                    W -= 0.035 * gW
                    b -= 0.035 * gb
                    if cname == client_names[0]:
                        total_steps += 1
            la, lf, ll = eval_head(Xc, yc, W, b)
            local_Ws.append(W)
            local_bs.append(b)
            weights.append(len(cidx))
            client_rows.append({
                "client_name": cname,
                "is_simulated": True,
                "local_sample_count": int(len(cidx)),
                "local_loss": round(ll, 4),
                "local_accuracy": round(la, 4),
                "local_macro_f1": round(lf, 4),
            })
        tw = sum(weights)
        W_g = sum(W * (w / tw) for W, w in zip(local_Ws, weights))
        b_g = sum(b * (w / tw) for b, w in zip(local_bs, weights))
        ga, gf, gl = eval_head(F_test, y_test, W_g, b_g)
        eps = compute_rdp_epsilon(noise_multiplier, 32.0 / len(splits[0]), total_steps, delta=delta)
        rounds_out.append({
            "round_number": rnd,
            "global_accuracy": round(ga, 4),
            "global_macro_f1": round(gf, 4),
            "global_loss": round(gl, 4),
            "dp_enabled": noise_multiplier > 0,
            "dp_epsilon": None if math.isinf(eps) else eps,
            "dp_delta": delta if noise_multiplier > 0 else None,
            "clients": client_rows,
        })

    return {
        "available": True,
        "is_simulated_federation": True,
        "run_id": f"fedavg-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
        "noise_multiplier": noise_multiplier,
        "clip_norm": clip_norm,
        "rounds": rounds_out,
    }
