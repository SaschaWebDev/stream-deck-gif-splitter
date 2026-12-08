export function UserManual() {
  return (
    <section className='hw-screen-panel hw-faq-panel'>
      <div className='hw-panel-header'>
        <div className='hw-led hw-led-blue' />
        <h2 className='hw-panel-title'>USER MANUAL</h2>
      </div>

      <div className='hw-faq-list'>
        <details className='hw-faq-item'>
          <summary>What is this tool?</summary>
          <p>
            This is a browser-based tool that splits animated GIF files
            into a grid of smaller animated tiles, designed to be used as
            animated backgrounds on Elgato Stream Deck devices. All
            processing happens locally in your browser — no files are
            uploaded to any server.
          </p>
        </details>
        <details className='hw-faq-item'>
          <summary>Which Stream Deck models are supported?</summary>
          <p>
            We currently support the Stream Deck MK.2 (5×3), Stream Deck
            XL (8×4), Stream Deck Mini (3×2), Stream Deck + (4×2),
            Stream Deck Neo (4×2), Stream Deck + XL (9×4), and the
            Stream Deck Mobile app with a freely configurable grid from
            1×1 up to 8×8 — enter the columns and rows you use in the
            mobile app. Each preset automatically adjusts the
            crop dimensions and tile sizes to match the device. You can
            also enable <strong>Custom Grid</strong> to use a smaller
            sub-area of your device (e.g. a 6×3 region on your 8×4 XL)
            and position it anywhere on the button layout. Note that the
            .streamDeckProfile export is not available for Stream Deck
            Mobile — use the ZIP download and assign the tiles in the
            mobile app instead.
          </p>
        </details>
        <details className='hw-faq-item'>
          <summary>How do I set up the tiles on my Stream Deck?</summary>
          <p>
            <strong>Option 1 — ZIP download:</strong> Extract the folder
            and assign each numbered tile to the corresponding button
            position in the Elgato Stream Deck software. Tiles are
            numbered left-to-right, top-to-bottom to match the button
            layout. You can also drag and drop the GIF tiles onto the
            Stream Deck buttons to insert them quicker.
          </p>
          <p>
            <strong>Option 2 — .streamDeckProfile:</strong> Download the
            .streamDeckProfile file and open it. The Stream Deck software
            will automatically detect it and prompt you to install it.
            This creates a separate profile alongside your existing ones,
            so you can use it as a starting point or just preview how the
            animated background looks on your device. The profile opens on
            a page with a single &quot;GIF&quot; button that leads to the
            animated background &mdash; use the &quot;Profile GIF button
            position&quot; grid next to the download button to choose which
            key it sits on. Inside the folder, the top-left key takes you
            back. The other keys only show the animation, so you can assign
            your own actions to them.
          </p>
          <p>
            Check out{' '}
            <a
              href='https://youtu.be/uMJPHHkHC9k?si=nRqH2r-mB7Tkm97m&t=300'
              target='_blank'
              rel='noopener noreferrer'
            >
              this video
            </a>{' '}
            for a quick tutorial.
          </p>
        </details>
        <details className='hw-faq-item'>
          <summary>Can I put icons on top of the tiles?</summary>
          <p>
            Yes. After splitting, click &quot;Choose icons for my tiles!&quot;
            below the preview to open the icon picker.
            Search the free Iconify library or upload your own icon (PNG,
            SVG, GIF, JPG or WebP), then drag it onto a key, or click a key
            and then click an icon. With a key selected you can change the
            icon&apos;s color (single-color icons only), its size and its drop
            shadow, and add a text label. Animated GIF icons keep animating.
          </p>
          <p>
            Icons are drawn into the tiles when you download, so they show
            up in both the ZIP and the .streamDeckProfile. Labels are drawn
            into the ZIP tiles; in the profile they become the key&apos;s
            title, so you can still edit them in the Stream Deck software.
            Icons come from many open-source sets with different licenses,
            so check an icon&apos;s license before sharing your result.
          </p>
        </details>
        <details className='hw-faq-item'>
          <summary>Why is the animation out of sync or laggy?</summary>
          <p>
            <strong>Out of sync:</strong> Animated buttons falling out of
            sync is a common issue. To fix it, click the "Profile"
            dropdown in the Stream Deck software, switch to the Default
            Profile, then switch back. This forces all animations to
            restart at the same time.
          </p>
          <p>
            <strong>Laggy or poor quality:</strong> The output quality
            depends heavily on your input GIF. Files with long animation
            cycles or large file sizes may not display well on the
            hardware. Try using a shorter or smaller GIF if the result
            looks off.
          </p>
        </details>
        <details className='hw-faq-item'>
          <summary>Can I use the LCD touchscreen area for GIFs?</summary>
          <p>
            Unfortunately, the LCD touchscreen strip (found on devices
            like the Stream Deck + and Stream Deck + XL) does not
            support animated GIFs. Only
            the physical button positions can display animated
            backgrounds.
          </p>
        </details>
        <details className='hw-faq-item'>
          <summary>How does the processing work?</summary>
          <p>
            All processing is done entirely in your browser using
            ffmpeg.wasm — your files never leave your device. The ffmpeg
            library (~31 MB) is loaded once from a CDN and cached by your
            browser, so the first use may take a moment but subsequent
            visits will be much faster. We use a high-quality two-pass
            encoding process with optimal palette generation and
            Floyd-Steinberg dithering to preserve as much quality as
            possible. The crop preview lets you review the result before
            splitting. Enable <strong>Custom Crop</strong> to drag the
            crop region and choose which area to keep instead of
            center-cropping. Enable <strong>Custom Loop</strong> to trim
            the animation length — drag the timeline handles to select
            which portion of the GIF to keep. Enable{' '}
            <strong>Custom Grid</strong> to use fewer columns and rows
            than the full device — set the grid size with the number
            inputs, then use the arrow buttons to position the tile area
            on your device. The output mockup shows the full device with
            your tiles in place and unused slots blacked out. Both the
            ZIP and .streamDeckProfile exports use the correct button
            positions.
          </p>
        </details>
      </div>
    </section>
  );
}
