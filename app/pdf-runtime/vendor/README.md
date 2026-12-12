# Siglum Engine 0.2.2

Browser wrapper and Web Worker from [Siglum Engine](https://github.com/SiglumProject/siglum) (MIT).
The wrapper fetches version-matched [BusyTeX and TeX Live runtime assets](https://github.com/SiglumProject/siglum/releases)
from the upstream package CDN when requested. See the accompanying notices for the bundled JavaScript.
The report and its images are passed to the compiler inside the browser.

To refresh the JavaScript for the pinned versions:

1. Run `npm ci --ignore-scripts` in this directory.
2. Run `npm run build` and review the generated files and licenses.
