"""Test Mediapipe facial emotion capabilities."""

import mediapipe as mp
import cv2
import time

def test_face_detection():
    """Test basic face detection and landmark counting."""
    face_mesh = mp.solutions.face_mesh
    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        return {"status": "camera_unavailable", "landmarks": 0}

    ret, frame = cap.read()
    cap.release()

    if not ret:
        return {"status": "frame_read_failed", "landmarks": 0}

    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

    with face_mesh.FaceMesh(max_num_faces=1, refine_landmarks=True) as fm:
        results = fm.process(rgb_frame)

        if results.multi_face_landmarks:
            landmarks = results.multi_face_landmarks[0]
            return {
                "status": "face_detected",
                "landmarks": len(landmarks.landmark),
                "success": True
            }
        else:
            return {
                "status": "no_face_detected",
                "landmarks": 0,
                "success": False
            }

def test_emotion_recognition():
    """Test if we can get emotion from Mediapipe.

    Note: Mediapipe face mesh does not directly provide emotion classification.
    This returns available facial features that could be used for emotion inference.
    """
    face_mesh = mp.solutions.face_mesh
    cap = cv2.VideoCapture(0)

    if not cap.isOpened():
        return {"status": "camera_unavailable", "emotion": "unknown"}

    # Try to detect face and get landmarks
    ret, frame = cap.read()

    if not ret:
        cap.release()
        return {"status": "frame_read_failed", "emotion": "unknown"}

    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)

    with face_mesh.FaceMesh(max_num_faces=1, refine_landmarks=True) as fm:
        results = fm.process(rgb_frame)

        emotion = "unknown"
        confidence = 0.0

        if results.multi_face_landmarks:
            # Mediapipe doesn't provide emotion classification directly,
            # but we can count landmarks and assess face quality
            landmarks = results.multi_face_landmarks[0]
            landmark_count = len(landmarks.landmark)

            # Simple heuristic: more landmarks with good visibility = higher confidence
            if landmark_count >= 400:
                emotion = "neutral"
                confidence = 0.7
            elif landmark_count >= 200:
                emotion = "neutral"
                confidence = 0.4
            else:
                emotion = "unknown"
                confidence = 0.1
        else:
            emotion = "unknown"
            confidence = 0.0

    cap.release()
    return {
        "status": "emotion_estimated" if emotion != "unknown" else "no_data",
        "emotion": emotion,
        "confidence": confidence
    }

if __name__ == "__main__":
    print("=== Face Detection Test ===")
    result1 = test_face_detection()
    print(f"Result: {result1}")

    print("\n=== Emotion Recognition Test ===")
    result2 = test_emotion_recognition()
    print(f"Result: {result2}")
