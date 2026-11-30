// release.mjs: a trimmed copy of GitHub's answer for the latest kensteele/manualyst-releases release (v0.1.0,
// read 2026-11-30) and its SHA256SUMS.txt, for the release check's tests and the browser test of the download page.
export const release = {
  "html_url": "https://github.com/kensteele/manualyst-releases/releases/tag/v0.1.0",
  "tag_name": "v0.1.0",
  "name": "Manualyst 0.1.0",
  "draft": false,
  "prerelease": false,
  "published_at": "2026-11-30T02:41:08Z",
  "assets": [
    {
      "name": "Manualyst-0.1.0-arm64.dmg",
      "size": 119892422,
      "digest": "sha256:499d75a70dbc9701bdabacc0421fdc6880e868cdf97a7f19ed412d3661846ef6",
      "content_type": "application/x-apple-diskimage",
      "browser_download_url": "https://github.com/kensteele/manualyst-releases/releases/download/v0.1.0/Manualyst-0.1.0-arm64.dmg"
    },
    {
      "name": "Manualyst-0.1.0-x64.dmg",
      "size": 127177189,
      "digest": "sha256:3baa477283a420d916ff0a04f6468e6efa3b85703cae839ec74c10ae6031063e",
      "content_type": "application/x-apple-diskimage",
      "browser_download_url": "https://github.com/kensteele/manualyst-releases/releases/download/v0.1.0/Manualyst-0.1.0-x64.dmg"
    },
    {
      "name": "SHA256SUMS.txt",
      "size": 182,
      "digest": "sha256:ae0c655b22ba05200bda5a5b4657aa90e0fa40d1eaa2a1d0fc0848015ffc16a5",
      "content_type": "text/plain; charset=utf-8",
      "browser_download_url": "https://github.com/kensteele/manualyst-releases/releases/download/v0.1.0/SHA256SUMS.txt"
    }
  ]
}
;

export const sums = `499d75a70dbc9701bdabacc0421fdc6880e868cdf97a7f19ed412d3661846ef6  Manualyst-0.1.0-arm64.dmg
3baa477283a420d916ff0a04f6468e6efa3b85703cae839ec74c10ae6031063e  Manualyst-0.1.0-x64.dmg`;
