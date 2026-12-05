import cv2
import numpy as np
import os

sample_dir = os.path.join(os.path.dirname(__file__), "sample_images")
os.makedirs(sample_dir, exist_ok=True)

def create_synthetic_fundus(filename, blur=False, dark=False, add_lesions=False):
    size = 600
    # Create dark circular aperture
    img = np.zeros((size, size, 3), dtype=np.uint8)
    center = (size // 2, size // 2)
    radius = int(size * 0.46)
    
    # Base orange-red retinal background
    base_color = (25, 65, 195) if not dark else (8, 20, 60)
    cv2.circle(img, center, radius, base_color, -1)
    
    # Add radial brightness gradient (center slightly brighter)
    y, x = np.ogrid[:size, :size]
    dist = np.sqrt((x - center[0])**2 + (y - center[1])**2)
    mask = dist <= radius
    gradient = np.clip(1.0 - (dist / radius) * 0.45, 0.4, 1.2)
    
    for c in range(3):
        img[:, :, c] = np.where(mask, np.clip(img[:, :, c] * gradient, 0, 255).astype(np.uint8), 0)
        
    # Draw Optic Disc (yellowish oval on nasal side, e.g. x=190, y=300)
    od_center = (int(size * 0.32), int(size * 0.50))
    od_axes = (int(size * 0.08), int(size * 0.10))
    cv2.ellipse(img, od_center, od_axes, 0, 0, 360, (140, 220, 255) if not dark else (40, 70, 90), -1)
    # Inner optic cup
    cv2.ellipse(img, od_center, (int(od_axes[0]*0.55), int(od_axes[1]*0.55)), 0, 0, 360, (180, 240, 255) if not dark else (60, 90, 110), -1)

    # Draw retinal blood vessels emanating from optic disc
    vessel_color = (15, 25, 120) if not dark else (5, 8, 40)
    branches = [
        # Superior temporal
        [(od_center[0], od_center[1]), (240, 230), (310, 180), (410, 150), (480, 160)],
        # Inferior temporal
        [(od_center[0], od_center[1]), (250, 370), (330, 420), (420, 440), (490, 420)],
        # Superior nasal
        [(od_center[0], od_center[1]), (160, 240), (120, 190), (100, 160)],
        # Inferior nasal
        [(od_center[0], od_center[1]), (160, 360), (130, 410), (110, 450)],
    ]
    
    for branch in branches:
        pts = np.array(branch, np.int32).reshape((-1, 1, 2))
        cv2.polylines(img, [pts], isClosed=False, color=vessel_color, thickness=3, lineType=cv2.LINE_AA)
        # Small side branches
        for i in range(1, len(branch)-1):
            bx, by = branch[i]
            offset = 25 if i % 2 == 0 else -25
            cv2.line(img, (bx, by), (bx + 30, by + offset), vessel_color, 1, lineType=cv2.LINE_AA)

    # Fovea / Macula (darker spot temporal to disc, x=370, y=300)
    fovea_center = (int(size * 0.62), int(size * 0.50))
    cv2.circle(img, fovea_center, int(size * 0.05), (15, 45, 150) if not dark else (4, 12, 45), -1)

    if add_lesions:
        # Microaneurysms: small red dots
        for pt in [(350, 260), (390, 280), (330, 340), (420, 320), (310, 310)]:
            cv2.circle(img, pt, 3, (10, 15, 220), -1)
        # Hard exudate: tiny bright yellow specks
        for pt in [(410, 250), (415, 255), (405, 260)]:
            cv2.circle(img, pt, 2, (150, 240, 255), -1)

    # Soft aperture edge blur
    img = cv2.GaussianBlur(img, (3, 3), 0)

    if blur:
        # Heavily blur image to fail blur detection
        img = cv2.GaussianBlur(img, (31, 31), 15)

    out_path = os.path.join(sample_dir, filename)
    cv2.imwrite(out_path, img)
    print(f"Created sample: {out_path}")
    return out_path

if __name__ == "__main__":
    create_synthetic_fundus("sample_good_normal.jpg", blur=False, dark=False, add_lesions=False)
    create_synthetic_fundus("sample_good_npdr.jpg", blur=False, dark=False, add_lesions=True)
    create_synthetic_fundus("sample_unsuitable_blurry.jpg", blur=True, dark=True, add_lesions=False)

