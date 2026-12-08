"use client";

let modelsPromise: Promise<typeof import("@vladmandic/face-api")> | null = null;

async function loadFaceModels(): Promise<typeof import("@vladmandic/face-api")> {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      const faceapi = await import("@vladmandic/face-api");
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri("/models"),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri("/models"),
        faceapi.nets.faceRecognitionNet.loadFromUri("/models"),
      ]);
      return faceapi;
    })();
  }
  return modelsPromise;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image."));
    img.src = src;
  });
}

export interface FaceVerificationResult {
  verified: boolean;
  distance: number;
  confidencePercent: number;
  descriptor: number[];
}

export async function compareFacesClient(
  uploadedPhotoDataUrl: string,
  webcamCaptureDataUrl: string,
  threshold = 0.55
): Promise<FaceVerificationResult> {
  const faceapi = await loadFaceModels();
  const options = new faceapi.TinyFaceDetectorOptions({
    inputSize: 320,
    scoreThreshold: 0.4,
  });

  const [uploadedImg, webcamImg] = await Promise.all([
    loadImageElement(uploadedPhotoDataUrl),
    loadImageElement(webcamCaptureDataUrl),
  ]);

  const uploadedDetection = await faceapi
    .detectSingleFace(uploadedImg, options)
    .withFaceLandmarks(true)
    .withFaceDescriptor();

  if (!uploadedDetection) {
    throw new Error(
      "No clear face detected in your uploaded photograph. Please upload a well-lit front-facing photo."
    );
  }

  const webcamDetection = await faceapi
    .detectSingleFace(webcamImg, options)
    .withFaceLandmarks(true)
    .withFaceDescriptor();

  if (!webcamDetection) {
    throw new Error(
      "No face detected in the live webcam capture. Look directly at the camera in good lighting and retry."
    );
  }

  const distance = faceapi.euclideanDistance(
    uploadedDetection.descriptor,
    webcamDetection.descriptor
  );

  const verified = distance < threshold;
  const confidencePercent = Math.max(
    0,
    Math.min(99, Math.round((1 - Math.min(distance, 1)) * 100))
  );

  return {
    verified,
    distance: Number(distance.toFixed(4)),
    confidencePercent,
    descriptor: Array.from(uploadedDetection.descriptor),
  };
}
