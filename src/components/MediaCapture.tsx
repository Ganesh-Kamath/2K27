import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, Video, X } from 'lucide-react';
import { Button, Dialog } from '@/components/ui';
import { saveMediaAsset } from '@/services/mediaService';
import type { MediaAssetRecord, ModuleName } from '@/types/records';
import { useToast } from '@/app/providers/ToastProvider';

interface MediaCaptureProps {
  parentModule: ModuleName;
  parentId: string;
  date: string;
  role?: string;
  accept?: string;
  onUploaded: (assets: MediaAssetRecord[]) => void;
  compact?: boolean;
}

export function MediaCapture({
  parentModule,
  parentId,
  date,
  role = 'attachment',
  accept = 'image/*,video/*',
  onUploaded,
  compact = false,
}: MediaCaptureProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoPreviewRef = useRef<HTMLVideoElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [progress, setProgress] = useState<number | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState<'photo' | 'video'>('photo');
  const [recording, setRecording] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const stopStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, []);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const uploaded: MediaAssetRecord[] = [];
    try {
      setProgress(5);
      for (let i = 0; i < files.length; i += 1) {
        const file = files.item(i);
        if (!file) continue;
        if (file.size === 0) {
          throw new Error(`"${file.name}" is empty (0 bytes) and cannot be saved.`);
        }
        if (
          file.type &&
          !file.type.startsWith('image/') &&
          !file.type.startsWith('video/')
        ) {
          throw new Error(`Unsupported file type "${file.type}" for "${file.name}".`);
        }
        const asset = await saveMediaAsset({
          file,
          date,
          parentModule,
          parentId,
          role,
          onProgress: (p) => setProgress(Math.round(((i + p / 100) / files.length) * 100)),
        });
        uploaded.push(asset);
      }
      if (uploaded.length > 0) {
        onUploaded(uploaded);
        showToast({
          title: 'Media saved',
          description: `${uploaded.length} file${uploaded.length > 1 ? 's' : ''} preserved locally.`,
          tone: 'success',
        });
      }
    } catch (err) {
      showToast({
        title: 'Media upload failed',
        description: err instanceof Error ? err.message : 'Unable to store media.',
        tone: 'error',
      });
    } finally {
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const openCamera = async (mode: 'photo' | 'video') => {
    setCameraMode(mode);
    setCameraError(null);
    setCameraOpen(true);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is not available in this browser. Use "Select Files" instead.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: mode === 'video',
      });
      streamRef.current = stream;
      if (videoPreviewRef.current) {
        videoPreviewRef.current.srcObject = stream;
      }
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? `Camera permission denied or unavailable: ${err.message}`
          : 'Camera permission denied or unavailable.'
      );
    }
  };

  const closeCamera = () => {
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
    stopStream();
    setCameraOpen(false);
  };

  const capturePhoto = async () => {
    const video = videoPreviewRef.current;
    if (!video || !streamRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.92)
    );
    if (!blob) return;

    const asset = await saveMediaAsset({
      file: blob,
      fileName: `photo-${date}-${Date.now()}.jpg`,
      kind: 'photo',
      date,
      parentModule,
      parentId,
      role,
    });
    onUploaded([asset]);
    showToast({ title: 'Photo captured', tone: 'success' });
    closeCamera();
  };

  const toggleVideoRecording = () => {
    if (!streamRef.current) return;
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    const chunks: BlobPart[] = [];
    const recorder = new MediaRecorder(streamRef.current);
    mediaRecorderRef.current = recorder;

    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    recorder.onstop = async () => {
      const mimeType = recorder.mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: mimeType });
      if (blob.size > 0) {
        const asset = await saveMediaAsset({
          file: blob,
          fileName: `video-${date}-${Date.now()}.webm`,
          kind: 'video',
          date,
          parentModule,
          parentId,
          role,
        });
        onUploaded([asset]);
        showToast({ title: 'Video saved', tone: 'success' });
      }
      stopStream();
      setCameraOpen(false);
    };

    recorder.start();
    setRecording(true);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        multiple
        className="sr-only"
        onChange={(e) => void handleFiles(e.target.files)}
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
        <Button
          variant="secondary"
          size={compact ? 'sm' : 'md'}
          onClick={() => fileInputRef.current?.click()}
        >
          <ImagePlus size={15} />
          Select Files
        </Button>
        <Button
          variant="secondary"
          size={compact ? 'sm' : 'md'}
          onClick={() => void openCamera('photo')}
        >
          <Camera size={15} />
          Take Photo
        </Button>
        {accept.includes('video') ? (
          <Button
            variant="secondary"
            size={compact ? 'sm' : 'md'}
            onClick={() => void openCamera('video')}
          >
            <Video size={15} />
            Record Video
          </Button>
        ) : null}
      </div>

      {progress !== null ? (
        <div style={{ fontSize: 'var(--text-xs)', color: 'var(--accent-gold)' }}>
          Saving media… {progress}%
        </div>
      ) : null}

      <Dialog
        open={cameraOpen}
        onClose={closeCamera}
        title={cameraMode === 'photo' ? 'Camera Capture' : 'Video Recording'}
        description="Your browser will request camera permission before capturing."
        footer={
          <>
            <Button variant="ghost" onClick={closeCamera}>
              <X size={15} />
              Cancel
            </Button>
            {!cameraError && cameraMode === 'photo' ? (
              <Button variant="primary" onClick={() => void capturePhoto()}>
                Capture Photo
              </Button>
            ) : null}
            {!cameraError && cameraMode === 'video' ? (
              <Button
                variant={recording ? 'danger' : 'primary'}
                onClick={toggleVideoRecording}
              >
                {recording ? 'Stop & Save' : 'Start Recording'}
              </Button>
            ) : null}
          </>
        }
      >
        {cameraError ? (
          <p style={{ color: 'var(--status-danger)', fontSize: 'var(--text-sm)' }}>{cameraError}</p>
        ) : (
          <video
            ref={videoPreviewRef}
            autoPlay
            playsInline
            muted
            style={{
              width: '100%',
              borderRadius: 'var(--radius-md)',
              backgroundColor: '#000',
              maxHeight: '340px',
              objectFit: 'cover',
            }}
          />
        )}
      </Dialog>
    </div>
  );
}
