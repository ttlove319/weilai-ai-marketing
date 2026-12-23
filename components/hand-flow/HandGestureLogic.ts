import { GestureType, Point } from './types';
// Remove direct import to avoid build issues with missing types/packages
// import { NormalizedLandmarkList } from '@mediapipe/hands';

export class GestureRecognizer {
  private history: Point[] = [];
  private readonly historyLimit = 10;
  private lastGesture: GestureType = 'NONE';
  private swipeCooldown = 0;

  // Configuration
  private readonly SWIPE_THRESHOLD = 0.1; // Movement distance threshold
  private readonly FINGER_CURL_THRESHOLD = 0.1; // Threshold to consider finger curled
  
  // Click/Pinch detection
  private lastPinchTime = 0;
  private pinchCount = 0;
  private isPinchActive = false;
  private readonly PINCH_THRESHOLD = 0.05; // Distance threshold for pinch

  constructor() {}

  /**
   * Process landmarks to detect current static pose and dynamic gestures
   */
  public process(landmarks: any[]): { gesture: GestureType; cursor?: Point } {
    if (!landmarks || landmarks.length === 0) {
      this.history = [];
      return { gesture: 'NONE' };
    }

    const wrist = landmarks[0];
    const indexTip = landmarks[8];
    const middleTip = landmarks[12];
    const ringTip = landmarks[16];
    const pinkyTip = landmarks[20];

    // Update history for dynamic gestures
    this.updateHistory({ x: wrist.x, y: wrist.y });

    // 1. Detect Static Poses
    const isFist = this.isFist(landmarks);
    const isOpenPalm = this.isOpenPalm(landmarks);
    const isPointing = this.isPointing(landmarks);
    const isPinch = this.isPinch(landmarks);

    let currentGesture: GestureType = 'NONE';

    // 2. Detect Dynamic Gestures (Swipes)
    // Only detect swipe if we have enough history and not in cooldown
    if (this.swipeCooldown > 0) {
      this.swipeCooldown--;
    } else {
      const swipe = this.detectSwipe();
      if (swipe !== 'NONE') {
        currentGesture = swipe;
        this.swipeCooldown = 15; // Cooldown frames
        return { gesture: currentGesture };
      }
    }

    // 3. Detect Click (Double Pinch Logic)
    if (isPinch && !this.isPinchActive) {
      // Pinch started
      this.isPinchActive = true;
      const now = Date.now();
      
      // Check for double click window (600ms)
      if (now - this.lastPinchTime < 600) {
        this.pinchCount++;
      } else {
        this.pinchCount = 1;
      }
      this.lastPinchTime = now;
      
    } else if (!isPinch && this.isPinchActive) {
      // Pinch released
      this.isPinchActive = false;
      
      // Trigger CLICK on second release
      if (this.pinchCount === 2) {
        currentGesture = 'CLICK';
        this.pinchCount = 0;
      }
    }

    // 4. Prioritize Static Gestures if no swipe/click
    if (currentGesture === 'NONE') {
        if (isFist) {
          currentGesture = 'FIST';
        } else if (isPointing) {
          currentGesture = 'POINT';
        } else if (isOpenPalm) {
          currentGesture = 'OPEN_PALM';
        }
    }

    // Return cursor position (index tip) if pointing, open palm OR pinching
    let cursor: Point | undefined;
    if (isPointing || isOpenPalm || isPinch) {
      cursor = { x: indexTip.x, y: indexTip.y };
    }

    return { gesture: currentGesture, cursor };
  }

  private updateHistory(point: Point) {
    this.history.push(point);
    if (this.history.length > this.historyLimit) {
      this.history.shift();
    }
  }

  private detectSwipe(): GestureType {
    if (this.history.length < 5) return 'NONE';

    const start = this.history[0];
    const end = this.history[this.history.length - 1];

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < this.SWIPE_THRESHOLD) return 'NONE';

    // Horizontal vs Vertical
    if (Math.abs(dx) > Math.abs(dy)) {
      // Horizontal
      return dx > 0 ? 'SWIPE_RIGHT' : 'SWIPE_LEFT'; // Camera is mirrored usually? We handle mirroring in UI or here. 
      // Assuming camera input is mirrored (user moves right, image moves right), 
      // but usually webcam is mirrored. If user moves hand Right (their right), in mirrored video it goes Right.
      // So dx > 0 is Right.
    } else {
      // Vertical
      return dy > 0 ? 'SWIPE_DOWN' : 'SWIPE_UP';
    }
  }

  private isFingerExtended(landmarks: any[], fingerTipIdx: number, fingerPipIdx: number): boolean {
    return landmarks[fingerTipIdx].y < landmarks[fingerPipIdx].y; 
    // Simple Y check works for upright hand. 
    // Better: distance from wrist.
  }

  private isFingerCurled(landmarks: any[], tipIdx: number, pipIdx: number): boolean {
    const wrist = landmarks[0];
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];
    
    // Distance check: Tip closer to wrist than PIP = Curled
    const dTip = Math.hypot(tip.x - wrist.x, tip.y - wrist.y);
    const dPip = Math.hypot(pip.x - wrist.x, pip.y - wrist.y);
    
    return dTip < dPip;
  }

  private isFist(landmarks: any[]): boolean {
    // Thumb is special, check other 4
    return (
      this.isFingerCurled(landmarks, 8, 6) &&  // Index
      this.isFingerCurled(landmarks, 12, 10) && // Middle
      this.isFingerCurled(landmarks, 16, 14) && // Ring
      this.isFingerCurled(landmarks, 20, 18)    // Pinky
    );
  }

  private isOpenPalm(landmarks: any[]): boolean {
    return (
      !this.isFingerCurled(landmarks, 4, 3) &&  // Thumb (Tip vs IP for better stability)
      !this.isFingerCurled(landmarks, 8, 6) &&
      !this.isFingerCurled(landmarks, 12, 10) &&
      !this.isFingerCurled(landmarks, 16, 14) &&
      !this.isFingerCurled(landmarks, 20, 18)
    );
  }

  private isPointing(landmarks: any[]): boolean {
    return (
      !this.isFingerCurled(landmarks, 8, 6) && // Index extended
      this.isFingerCurled(landmarks, 12, 10) && // Others curled
      this.isFingerCurled(landmarks, 16, 14) &&
      this.isFingerCurled(landmarks, 20, 18)
    );
  }

  private isPinch(landmarks: any[]): boolean {
    const thumbTip = landmarks[4];
    const indexTip = landmarks[8];
    const distance = Math.hypot(thumbTip.x - indexTip.x, thumbTip.y - indexTip.y);
    return distance < this.PINCH_THRESHOLD;
  }
}
