# Board Maker – Windows desktop app

Shelf price board / ticket maker. This folder builds a normal Windows installer
(`BoardMaker-Setup-1.5.6.exe`) automatically on GitHub. **Works fully offline – the app never uses the internet.**

## Using the app (4 easy steps)
1. **Add your items** – press *Choose file* (Excel or CSV) or open *Type or paste items*.
2. **Pick a design** – tap a *Quick start* button (price board, 1×2, 2×2 landscape, price list).
3. **Check the preview** – the page on the right shows your tickets. Content is stretched to fill each
   border automatically, with an even gap between items so nothing overlaps. Yellow notes warn you if
   something needs attention. *Undo* and *Reset* are at the top.
4. **Preview & print** – shows every page exactly as it will print. Nothing prints until you press *Print now*.

Everything else (currency, header text and pictures, border, gap, auto-fit mode, saved designs) is under
**More options**. In *Fine-tune* you set the **header** separately (all centered, picture left, picture right, or hand placed; stretched or
kept at your size) and choose how the **items below the header** fit (*Fill everything*, *Keep height*, or *Off* to place by hand).
Nothing ever goes outside the border, even when placed by hand.
You can click, drag and resize any item (text or picture) directly on the preview. The first time you move something,
its zone (header or items below) switches to hand placed so your change stays.
The **Barcode** option shows *Bars + number*, *Number only*, *Bars only*, or hides it.

## 1. Put the files in your repository
Copy **everything in this folder** (including the hidden `.github` folder) into the
root of your repository, keeping the same folder structure:

```
.github/workflows/build.yml
app/index.html
build/icon.ico   build/icon.png
main.js   preload.js   package.json   .gitignore   README.md
```
Upload with `git add . && git commit -m "Desktop app" && git push`, or on github.com use
**Add file > Upload files** (drag the folders in; the `.github` folder must be uploaded too).

## 2. Build the installer
1. Open the repository on github.com > **Releases** > **Draft a new release**.
2. In **Choose a tag** type `v1.5.1`, choose **Create new tag on publish**, give a title, press **Publish release**.
   (Or from a terminal: `git tag v1.5.1 && git push origin v1.5.1`.)
3. Open the **Actions** tab. The job "Build Windows installer" runs for about 5 to 8 minutes.
4. When it turns green, go to **Releases** > **v1.5.1** > **Assets** and download
   `BoardMaker-Setup-1.5.6.exe`. Run it to install. A desktop shortcut and a Start-menu shortcut are created.

You can also run the job by hand: **Actions > Build Windows installer > Run workflow**;
the installer then appears as a download at the bottom of that run ("BoardMaker-Windows-installer").

## 3. Windows warning (normal)
The installer is not code-signed, so Windows SmartScreen may say "Windows protected your PC".
Press **More info > Run anyway**. (Removing this warning needs a paid code-signing certificate.)

## 4. Updating the app
1. Replace `app/index.html` with the new version of the app (it is one self-contained file; the barcode library is built in).
2. Raise `"version"` in `package.json` (for example `1.5.0`).
3. Publish a new release with the tag `v1.5.1`. Install the new `.exe` over the old one;
   saved models, items and settings are kept.

## Updating from a phone (one file)
One time only: open the repository, go into the folder `.github/workflows`, press **Add file > Upload files**
and upload `apply-update.yml`. Commit.

Every update after that: on the repository's main page press **Add file > Upload files**, upload the single
file `update.zip`, and commit. GitHub unpacks it, replaces the old project files with the new ones
(your `.github` folder is never touched) and deletes the zip (watch it in the **Actions** tab, about 20 seconds).
Then publish a new release with the next tag to build the installer.
If it says it cannot push, open **Settings > Actions > General > Workflow permissions** and choose
**Read and write permissions**.

## Offline by design
- The barcode library is built into `app/index.html`; nothing is loaded from the internet.
- The page has a strict Content-Security-Policy, and the desktop shell blocks every network request,
  new window, external link and permission request. Only local files and inline data are allowed.
- There is no update check, telemetry or account. (Building the installer on GitHub needs internet once;
  running the installed app does not.)

## 5. Where your data is kept
Models, header texts, pictures and settings are stored on that computer under
`%APPDATA%\board-maker`. Uninstalling does not delete them. To move them to another
computer, copy that folder.

## 6. Test on your own computer (optional)
Install Node.js (LTS), then in this folder run `npm install` and `npm start`.

## Troubleshooting
If the Actions job turns red, open it, copy the last 40 lines of the failing step and send them to me.
