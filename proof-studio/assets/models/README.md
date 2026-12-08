# Models

`face_detection_yunet_2023mar.onnx` is the YuNet face detector from the OpenCV Zoo
(https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet), released under the MIT licence.
`scripts/analyse.py` uses it through `cv2.FaceDetectorYN` to find faces and estimate head direction.
