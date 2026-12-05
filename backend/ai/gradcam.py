import base64
import cv2
import numpy as np
from ai.dr_classifier import load_dr_model, preprocess_fundus_for_model


def generate_real_gradcam(image_path_or_bytes, class_index=None):
    """
    Computes genuine Gradient-weighted Class Activation Mapping (Grad-CAM) using TensorFlow GradientTape
    over the final convolutional feature maps of the trained MobileNetV2 backbone.
    """
    model, err = load_dr_model()
    if model is None:
        return {
            "available": False,
            "error": err or "Trained model not configured; cannot compute Grad-CAM.",
        }

    batch, orig_bgr = preprocess_fundus_for_model(image_path_or_bytes)
    if batch is None or orig_bgr is None:
        return {"available": False, "error": "Failed to decode image for Grad-CAM."}

    import tensorflow as tf

    # Locate the MobileNetV2 inner base model and its last convolutional layer (out_relu)
    mobilenet_layer = None
    for lyr in model.layers:
        if "mobilenetv2" in lyr.name.lower():
            mobilenet_layer = lyr
            break

    if mobilenet_layer is None:
        return {"available": False, "error": "Could not locate convolutional backbone for Grad-CAM."}

    target_layer_name = "out_relu"
    try:
        conv_layer = mobilenet_layer.get_layer(target_layer_name)
    except ValueError:
        conv_layer = mobilenet_layer.layers[-1]
        target_layer_name = conv_layer.name

    # Build a sub-model that outputs both the target conv activation and final logits/probabilities
    # Reconstruct forward pass from model.input through mobilenet sublayers to head
    conv_extractor = tf.keras.Model(
        inputs=mobilenet_layer.input,
        outputs=[conv_layer.output, mobilenet_layer.output],
    )

    # Identify head layers after mobilenet_layer
    head_layers = []
    after_backbone = False
    for lyr in model.layers:
        if after_backbone:
            head_layers.append(lyr)
        elif lyr is mobilenet_layer:
            after_backbone = True

    img_tensor = tf.cast(batch, tf.float32)
    preprocessed = tf.keras.applications.mobilenet_v2.preprocess_input(img_tensor)

    with tf.GradientTape() as tape:
        conv_outputs, backbone_out = conv_extractor(preprocessed, training=False)
        tape.watch(conv_outputs)
        x = backbone_out
        for h_lyr in head_layers:
            x = h_lyr(x, training=False)
        preds = x
        if class_index is None:
            class_index = int(tf.argmax(preds[0]).numpy())
        class_channel = preds[:, class_index]

    grads = tape.gradient(class_channel, conv_outputs)
    if grads is None:
        return {"available": False, "error": "Gradients were None during Grad-CAM pass."}

    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))
    conv_outputs_val = conv_outputs[0]
    heatmap = tf.reduce_sum(conv_outputs_val * pooled_grads, axis=-1)
    heatmap = tf.maximum(heatmap, 0)
    max_val = tf.reduce_max(heatmap)
    if max_val > 0:
        heatmap = heatmap / max_val
    heatmap_np = heatmap.numpy()

    h, w = orig_bgr.shape[:2]
    heatmap_resized = cv2.resize(heatmap_np, (w, h), interpolation=cv2.INTER_CUBIC)

    # Restrict Grad-CAM strictly to the retinal/eye foreground region (exclude black/dark background)
    gray_orig = cv2.cvtColor(orig_bgr, cv2.COLOR_BGR2GRAY)
    eye_mask = (gray_orig > 10).astype(np.uint8)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
    eye_mask = cv2.morphologyEx(eye_mask, cv2.MORPH_CLOSE, kernel)
    eye_mask_f = cv2.GaussianBlur(eye_mask.astype(np.float32), (11, 11), 0)

    heatmap_masked = heatmap_resized * eye_mask_f
    max_masked = float(np.max(heatmap_masked))
    if max_masked > 0:
        heatmap_masked = heatmap_masked / max_masked

    heatmap_uint8 = np.uint8(np.clip(heatmap_masked * 255.0, 0, 255))
    heatmap_colored = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)
    # Keep background outside the eye pure black in both standalone heatmap and overlay
    eye_mask_3c = eye_mask_f[:, :, None]
    heatmap_colored = np.uint8(heatmap_colored.astype(np.float32) * eye_mask_3c)

    alpha = 0.42 * eye_mask_3c
    overlay = np.uint8(orig_bgr.astype(np.float32) * (1.0 - alpha) + heatmap_colored.astype(np.float32) * alpha)

    _, overlay_buf = cv2.imencode(".jpg", overlay, [int(cv2.IMWRITE_JPEG_QUALITY), 92])
    _, heatmap_buf = cv2.imencode(".jpg", heatmap_colored, [int(cv2.IMWRITE_JPEG_QUALITY), 92])

    overlay_bytes = overlay_buf.tobytes()
    heatmap_bytes = heatmap_buf.tobytes()

    return {
        "available": True,
        "method": "Grad-CAM (Gradient-weighted Class Activation Mapping)",
        "target_layer": f"{mobilenet_layer.name}/{target_layer_name}",
        "target_class_index": class_index,
        "explanation": (
            "Grad-CAM visualizes spatial regions in the retinal image whose convolutional activations "
            "most strongly influenced the model's predicted grade. Warmer regions (red/yellow) indicate higher "
            "gradient contribution. It is an explainability aid, not a confirmed lesion segmentation or medical diagnosis."
        ),
        "overlay_base64": "data:image/jpeg;base64," + base64.b64encode(overlay_bytes).decode("utf-8"),
        "heatmap_base64": "data:image/jpeg;base64," + base64.b64encode(heatmap_bytes).decode("utf-8"),
        "overlay_bytes": overlay_bytes,
        "heatmap_bytes": heatmap_bytes,
    }
