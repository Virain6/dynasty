import { useState, useRef, useLayoutEffect } from "react";
export function PhotoControl({
  value,
  set,
}: {
  value: string;
  set: (s: string) => void;
}) {
  const [error, report] = useState("");
  const serial = useRef(0);
  useLayoutEffect(
    () => () => {
      serial.current++;
    },
    [],
  );
  return (
    <div className="photo-control">
      <label>
        Preview photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const ticket = ++serial.current;
            e.target.value = "";
            report("");
            if (
              !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
              file.size > 8 * 1024 * 1024
            ) {
              report("Choose a JPEG, PNG or WebP up to 8 MB.");
              return;
            }
            try {
              const image = await createImageBitmap(file);
              const canvas = document.createElement("canvas");
              canvas.width = canvas.height = 192;
              const size = Math.min(image.width, image.height);
              canvas
                .getContext("2d")!
                .drawImage(
                  image,
                  (image.width - size) / 2,
                  (image.height - size) / 2,
                  size,
                  size,
                  0,
                  0,
                  192,
                  192,
                );
              image.close();
              if (ticket === serial.current)
                set(canvas.toDataURL("image/jpeg", 0.86));
            } catch {
              if (ticket === serial.current)
                report("Unable to read that image. Choose another.");
            }
          }}
        />
      </label>
      <p>Private preview in this session only. Clears on reload or sign-out.</p>
      {value && (
        <button
          onClick={() => {
            serial.current++;
            set("");
          }}
        >
          Remove photo
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
