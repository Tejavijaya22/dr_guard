import os
import cv2
import numpy as np

# Defined OpenCV quality assessment thresholds (academic screening prototype)
DEFAULT_THRESHOLDS = {
    "min_width": 350,
    "min_height": 350,
    "min_blur_var": 15.0,
    "acceptable_blur_var": 10.0,
    "min_brightness": 35.0,
    "max_brightness": 215.0,
    "min_contrast": 25.0,
    "acceptable_contrast": 18.0,
    "min_quality_score": 50.0,
    "good_quality_score": 70.0,
    "bilateral_asymmetry_threshold": 2,
}

current_thresholds = dict(DEFAULT_THRESHOLDS)


def get_thresholds():
    return dict(current_thresholds)


def update_thresholds(new_thresh):
    for k, v in new_thresh.items():
        if k in current_thresholds:
            try:
                current_thresholds[k] = float(v) if k != "bilateral_asymmetry_threshold" else int(v)
            except (ValueError, TypeError):
                pass
    return dict(current_thresholds)


def _decode_image(image_input):
    if isinstance(image_input, str):
        if not os.path.exists(image_input):
            return None, f"Image file not found: {image_input}"
        img = cv2.imread(image_input)
        return img, None
    if isinstance(image_input, np.ndarray):
        return image_input, None
    if isinstance(image_input, (bytes, bytearray)):
        nparr = np.frombuffer(image_input, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        return img, None
    return None, "Unsupported image input type"


def assess_image_quality(image_input, thresholds=None):
    """
    Evaluates retinal image quality using OpenCV filters.
    Returns one of four defined statuses: Good, Acceptable, Poor, Unsuitable.
    If status is Unsuitable (or Poor with hard failure), DR prediction is blocked.
    """
    th = dict(current_thresholds)
    if thresholds:
        th.update(thresholds)

    img, err = _decode_image(image_input)
    if err or img is None or img.size == 0:
        return {
            "is_valid": False,
            "overall_status": "Unsuitable",
            "can_proceed": False,
            "overall_score": 0.0,
            "scoring_method": "Weighted OpenCV composite (35% Laplacian sharpness, 25% brightness centrality, 25% RMS contrast, 15% resolution)",
            "rejection_reason": err or "Could not decode image or image is empty.",
            "corrective_actions": ["Upload a valid JPG or PNG retinal fundus photograph."],
            "observations": ["Image decoding failed."],
            "issues": ["Invalid or corrupted image file."],
            "recommendation": "Upload a valid JPG, JPEG, or PNG retinal fundus image.",
        }

    height, width = img.shape[:2]
    channels = img.shape[2] if len(img.shape) > 2 else 1
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY) if channels >= 3 else img

    # Compute retinal foreground mask (pixels above near-black border) to avoid black borders skewing brightness/contrast
    fg_mask = gray > 10
    fg_ratio = float(np.mean(fg_mask))
    fg_pixels = gray[fg_mask] if np.any(fg_mask) else gray.ravel()

    # 1. Dimensions check
    dim_valid = width >= th["min_width"] and height >= th["min_height"]

    # 2. Blur / Sharpness (Laplacian variance)
    laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    blur_good = laplacian_var >= th["min_blur_var"]
    blur_acceptable = laplacian_var >= th.get("acceptable_blur_var", 10.0)
    if blur_good:
        blur_status = "Sharp"
    elif blur_acceptable:
        blur_status = "Slightly Soft"
    else:
        blur_status = "Blurry"

    # 3. Brightness (Mean grayscale intensity on active retinal region if substantial, else full frame)
    eval_pixels = fg_pixels if fg_ratio >= 0.20 else gray.ravel()
    mean_brightness = float(np.mean(eval_pixels))
    if mean_brightness < th["min_brightness"]:
        brightness_status = "Underexposed"
        brightness_valid = False
    elif mean_brightness > th["max_brightness"]:
        brightness_status = "Overexposed"
        brightness_valid = False
    else:
        brightness_status = "Optimal"
        brightness_valid = True

    # 4. Contrast (RMS std dev)
    contrast_val = float(np.std(eval_pixels))
    contrast_good = contrast_val >= th["min_contrast"]
    contrast_acceptable = contrast_val >= th.get("acceptable_contrast", 18.0)
    if contrast_good:
        contrast_status = "Good"
    elif contrast_acceptable:
        contrast_status = "Moderate"
    else:
        contrast_status = "Low Contrast"

    # 5. Solid / blank / non-informative frame check
    is_solid = contrast_val < 5.0 or laplacian_var < 3.0 or fg_ratio < 0.08

    # 5b. Retinal fundus color-profile check (retinal fundus scans have warm R > B choroidal tone)
    is_fundus_like = True
    if channels >= 3:
        fg_bgr = img[fg_mask] if np.any(fg_mask) else img.reshape(-1, 3)
        mean_b = float(np.mean(fg_bgr[:, 0]))
        mean_r = float(np.mean(fg_bgr[:, 2]))
        if (mean_r - mean_b) < 12.0:
            is_fundus_like = False

    # 6. Defined component scores (0 - 100)
    blur_score = min(100.0, (laplacian_var / (th["min_blur_var"] * 2.0)) * 100.0)
    brightness_dev = abs(mean_brightness - 128.0) / 128.0
    brightness_score = max(0.0, 100.0 * (1.0 - brightness_dev))
    contrast_score = min(100.0, (contrast_val / 55.0) * 100.0)
    dim_score = 100.0 if dim_valid else max(15.0, (min(width, height) / max(th["min_width"], 1)) * 100.0)

    overall_score = round(
        (0.35 * blur_score)
        + (0.25 * brightness_score)
        + (0.25 * contrast_score)
        + (0.15 * dim_score),
        1,
    )
    overall_score = max(0.0, min(100.0, overall_score))

    observations = []
    issues = []
    corrective_actions = []

    if not dim_valid:
        issues.append(f"Resolution too low ({width}x{height}px; minimum {int(th['min_width'])}x{int(th['min_height'])}px).")
        corrective_actions.append("Capture or export at higher resolution (at least 350x350 px).")
    else:
        observations.append(f"Resolution adequate ({width}x{height}px).")

    if not blur_acceptable:
        issues.append(f"Severe blur detected (Laplacian variance {laplacian_var:.1f} < {th.get('acceptable_blur_var', 10.0):.1f}).")
        corrective_actions.append("Stabilize the fundus camera/adapter, refocus on retinal vessels, and avoid motion during capture.")
    elif not blur_good:
        issues.append(f"Mild focus softness (Laplacian variance {laplacian_var:.1f} < {th['min_blur_var']:.1f}).")
        corrective_actions.append("Refocus slightly for crisper optic disc and vessel margins.")
    else:
        observations.append(f"Sharpness adequate (Laplacian variance {laplacian_var:.1f}).")

    if not brightness_valid:
        issues.append(f"Illumination is {brightness_status.lower()} (mean intensity {mean_brightness:.1f}, target {th['min_brightness']:.0f}-{th['max_brightness']:.0f}).")
        if brightness_status == "Underexposed":
            corrective_actions.append("Increase fundus illumination or align pupil center to avoid dark shadowing.")
        else:
            corrective_actions.append("Reduce illumination intensity or eliminate corneal/lens glare reflection.")
    else:
        observations.append(f"Illumination balanced (mean intensity {mean_brightness:.1f}).")

    if not contrast_acceptable:
        issues.append(f"Low tonal contrast (RMS std {contrast_val:.1f} < {th.get('acceptable_contrast', 18.0):.1f}).")
        corrective_actions.append("Ensure dark-room environment or clean optical lens to eliminate haze.")
    elif not contrast_good:
        issues.append(f"Moderate contrast (RMS std {contrast_val:.1f} < {th['min_contrast']:.1f}).")
        corrective_actions.append("Improve lighting uniformity if vascular detail is faint.")
    else:
        observations.append(f"Contrast clear (RMS std {contrast_val:.1f}).")

    if is_solid:
        issues.append("Frame appears blank, occluded, or lacks retinal structure.")
        corrective_actions.append("Ensure lens cap is removed and retina is centered in the field of view.")

    if not is_fundus_like:
        issues.append("Image does not match retinal fundus color/aperture characteristics.")
        corrective_actions.append("Use a compatible retinal/fundus camera or upload a genuine retinal fundus photograph.")

    # Four-tier status classification
    if is_solid or not is_fundus_like or not dim_valid or (not blur_acceptable) or (not brightness_valid and (mean_brightness < 20 or mean_brightness > 235)) or overall_score < th["min_quality_score"]:
        overall_status = "Unsuitable"
        can_proceed = False
    elif not blur_good or not brightness_valid or not contrast_acceptable:
        overall_status = "Poor"
        can_proceed = False
    elif not contrast_good or overall_score < th.get("good_quality_score", 70.0):
        overall_status = "Acceptable"
        can_proceed = True
    else:
        overall_status = "Good"
        can_proceed = True

    rejection_reason = None
    if not can_proceed:
        rejection_reason = "; ".join(issues) if issues else "Overall image quality score below minimum screening threshold."
        recommendation = "Image quality is insufficient for reliable AI screening. Please upload or capture a clearer retinal image."
    elif overall_status == "Acceptable":
        recommendation = "Image quality is acceptable for preliminary screening, though minor improvements in contrast/focus are recommended."
    else:
        recommendation = "Image quality is good and satisfies prototype screening benchmarks."

    return {
        "is_valid": True,
        "overall_status": overall_status,
        "can_proceed": can_proceed,
        "overall_score": overall_score,
        "scoring_method": "Weighted OpenCV composite (35% Laplacian sharpness, 25% brightness centrality, 25% RMS contrast, 15% resolution)",
        "observations": observations,
        "issues": issues,
        "rejection_reason": rejection_reason,
        "corrective_actions": corrective_actions,
        "recommendation": recommendation,
        "metrics": {
            "dimensions": {
                "width": int(width),
                "height": int(height),
                "aspect_ratio": round(float(width) / float(height), 2),
                "status": "Optimal" if dim_valid else "Below Minimum",
                "score": round(dim_score, 1),
            },
            "blur": {
                "metric_name": "Laplacian Variance",
                "value": round(laplacian_var, 2),
                "threshold": th["min_blur_var"],
                "status": blur_status,
                "is_sharp": blur_good,
                "score": round(blur_score, 1),
            },
            "brightness": {
                "metric_name": "Mean Grayscale Intensity",
                "value": round(mean_brightness, 2),
                "min_threshold": th["min_brightness"],
                "max_threshold": th["max_brightness"],
                "status": brightness_status,
                "is_optimal": brightness_valid,
                "score": round(brightness_score, 1),
            },
            "contrast": {
                "metric_name": "Standard Deviation (RMS)",
                "value": round(contrast_val, 2),
                "threshold": th["min_contrast"],
                "status": contrast_status,
                "is_good": contrast_good,
                "score": round(contrast_score, 1),
            },
        },
        "thresholds_used": th,
        "disclaimer": "Quality metrics are computed via OpenCV image-processing filters for research/prototype gating and are not clinically validated criteria.",
    }
