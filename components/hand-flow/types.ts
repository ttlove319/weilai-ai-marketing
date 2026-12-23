export type HandFlowState = 'IDLE' | 'DETECTING' | 'ACTIVE' | 'COOLDOWN';

export type GestureType = 
  | 'NONE'
  | 'OPEN_PALM'    // For activation
  | 'FIST'         // Return to home
  | 'POINT'        // Cursor / Hover
  | 'SWIPE_LEFT'   // Next
  | 'SWIPE_RIGHT'  // Prev / Back
  | 'SWIPE_UP'     // Scroll Up
  | 'SWIPE_DOWN'   // Scroll Down
  | 'TWO_FINGER_POINT' // Cursor
  | 'CLICK';       // Double tap or specific pinch (optional)

export interface Point {
  x: number;
  y: number;
  z?: number;
}

export interface HandFlowConfig {
  activationDuration: number; // ms, default 1500
  cooldownDuration: number;   // ms, default 1000
  swipeThreshold: number;     // 0-1, relative to screen width/height
  scrollSpeed: number;        // multiplier
  enableCursor: boolean;
  inactivityTimeout?: number; // ms, default 30000
}
