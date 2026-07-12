## 2024-06-21 - Added accessibility to UI Buttons
**Learning:** The application index.html lacked ARIA labels on buttons and visual focus rings/disabled states which makes it harder for keyboard users to navigate.
**Action:** Adding focus-visible outlining and disabled state opacities along with ARIA labels to button actions.

## 2024-10-24 - Cohesive Screen Reader Announcements for OTP Digits
**Learning:** Screen readers read individual dynamic digits disjointedly when split into separate elements. Generic elements with aria-label are ignored without semantic roles.
**Action:** Use a visually hidden (.sr-only) text node inside an aria-live container to announce space-separated digits cohesively, while hiding visual digits with aria-hidden="true".
## 2025-02-12 - Disabled States on Empty Actions
**Learning:** Actions like "Disconnect" were left enabled even when no devices were connected, leading to confusion. Furthermore, simply disabling buttons without providing context can be inaccessible for users wondering why it's unavailable.
**Action:** Dynamically set the `disabled` state based on `connectedDevices === 0` and add an explanatory `title` tooltip ("No devices to disconnect") to improve clarity and accessibility.
