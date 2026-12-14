# Open-Source AI Rotoscoping & Matting Reference

| Tool / GitHub Repo | Best Use Case | Input Needed | Output Quality |
| :--- | :--- | :--- | :--- |
| **MatAnyone 2** (`pq-yang/MatAnyone2`) | Cinema-grade temporal rotoscoping for moving subjects in video | Video + 1st-frame mask (e.g., SAM 2) | Temporal stability, fine hair & translucent edges |
| **SAM2Matting** (`FudanCVL/SAM2Matting`) | Open-world object tracking + alpha matting refinement | Video/Image + text, point, box, or mask prompt | Multi-category arbitrary products & people |
| **RobustVideoMatting** (`PeterL1n/RobustVideoMatting`) | Fully automatic real-time video background removal | Raw video only (zero manual masks) | Fast bulk processing, strong human/portrait matting |
| **BiRefNet** (`ZhengPeng7/BiRefNet`) | Ultra-sharp static cutouts & exploded product pieces | Single image or frame sequence | Razor-sharp high-res edges for print/collage cutouts |
| **backgroundremover** (`nadermx/backgroundremover`) | Simple local CLI batch removal | Image or MP4 CLI path | Quick prototyping & transparent WebM/MOV alpha |

## Alpha Export Formats for Multi-Engine Compositing
- **For HyperFrames / Remotion (Browser Chrome)**: PNG sequence (`rgba`), transparent WebM (`libvpx-vp9 -pix_fmt yuva420p`), or side-by-side luma matte video (`RGB` left + `Alpha` right decoded in CSS/WebGL/Canvas).
- **For After Effects / FFmpeg**: ProRes 4444 (`prores_ks -profile:v 4444 -pix_fmt yuva444p10le`) or lossless PNG sequence.
