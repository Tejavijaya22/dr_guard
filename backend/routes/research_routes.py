from flask import Blueprint, g, jsonify, request
from middleware.auth import require_auth, require_roles
from ai.dr_classifier import get_model_metrics
from federated_learning.fl_dp_service import load_fl_dp_results, run_custom_dp_fedavg_simulation
from services.audit_service import log_audit_event
from services.supabase_client import supabase_client, SupabaseServiceError

research_bp = Blueprint("research", __name__, url_prefix="/api/research")


@research_bp.route("/model-metrics", methods=["GET"])
@require_auth
def model_metrics():
    metrics = get_model_metrics()
    if not metrics:
        return jsonify({
            "available": False,
            "message": "Model evaluation metrics are not yet generated. Run training evaluation on APTOS 2019 first.",
        }), 200
    return jsonify({"available": True, "metrics": metrics}), 200


@research_bp.route("/federated-learning", methods=["GET"])
@require_auth
def get_federated_learning():
    fl_data = load_fl_dp_results()
    if not fl_data:
        return jsonify({
            "available": False,
            "message": "Federated learning simulation results not yet generated.",
        }), 200
    return jsonify({"available": True, "data": fl_data}), 200


@research_bp.route("/federated-learning/run", methods=["POST"])
@require_roles("hospital", "admin")
def trigger_federated_run():
    body = request.get_json(silent=True) or {}
    num_rounds = max(1, min(10, int(body.get("num_rounds", 3))))
    noise_multiplier = max(0.0, min(3.0, float(body.get("noise_multiplier", 0.0))))
    clip_norm = max(0.5, min(10.0, float(body.get("clip_norm", 2.0))))

    result = run_custom_dp_fedavg_simulation(
        num_rounds=num_rounds,
        noise_multiplier=noise_multiplier,
        clip_norm=clip_norm,
    )
    if not result.get("available"):
        return jsonify(result), 503

    # Persist rounds in Supabase federated_training_rounds if schema is available
    for rnd in result["rounds"]:
        for client in rnd["clients"]:
            try:
                supabase_client.insert_row(
                    "federated_training_rounds",
                    {
                        "round_number": rnd["round_number"],
                        "run_id": result["run_id"],
                        "client_name": client["client_name"],
                        "is_simulated": True,
                        "local_sample_count": client["local_sample_count"],
                        "local_loss": client["local_loss"],
                        "local_accuracy": client["local_accuracy"],
                        "global_accuracy": rnd["global_accuracy"],
                        "global_macro_f1": rnd["global_macro_f1"],
                        "dp_enabled": rnd["dp_enabled"],
                        "dp_epsilon": rnd["dp_epsilon"],
                        "dp_delta": rnd["dp_delta"],
                        "model_version": "dr-mobilenetv2-aptos2019-fedavg",
                        "aggregation_status": "aggregated",
                        "details": {"clip_norm": clip_norm, "noise_multiplier": noise_multiplier},
                    },
                    jwt_token=g.jwt_token,
                    use_service=supabase_client.has_service_role,
                )
            except SupabaseServiceError:
                pass

    log_audit_event(
        action="federated_training_run",
        outcome="success",
        user_profile_id=g.profile["id"],
        auth_user_id=g.auth_user["id"],
        resource_type="federated_training_rounds",
        record_id=result["run_id"],
        details={"rounds": num_rounds, "noise_multiplier": noise_multiplier},
        jwt_token=g.jwt_token,
    )
    return jsonify(result), 200


@research_bp.route("/differential-privacy", methods=["GET"])
@require_auth
def get_differential_privacy():
    fl_data = load_fl_dp_results()
    if not fl_data or not fl_data.get("dp_mechanism"):
        return jsonify({
            "implemented": False,
            "message": "Differential privacy evaluation results are not yet available.",
        }), 200
    return jsonify({
        "implemented": True,
        "dataset": fl_data.get("dataset"),
        "dp_mechanism": fl_data.get("dp_mechanism"),
    }), 200
