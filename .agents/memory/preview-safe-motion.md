---
name: Preview-safe entrance motion
description: Avoid blank headings and inspectors in static app captures when entrance motion is paused.
---

Keep essential shell and inspector content visible from the first frame of entrance animations; use translation rather than an initial opacity of zero.

**Why:** A full-page preview capture froze the shared entrance animation at its starting frame, leaving the masthead, page heading, and inspector invisible while the tree remained visible. Removing the initial opacity change made desktop and mobile captures show the complete interface.

**How to apply:** When adding or revising entrance motion, do not rely on animation completion to reveal essential content. Preserve reduced-motion support.
