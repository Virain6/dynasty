import photo from "./summit.jpg";
import { zone, type Booking } from "./domain";
import {
  recordText,
  percent,
  type Summary,
  sharePages,
  shareRows,
  type Format,
} from "./recap";

export function stamp(event: Booking) {
  return [
    new Date(event.starts_at).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: zone,
    }),
    event.location,
  ]
    .filter(Boolean)
    .join("  /  ");
}
export async function poster(
  event: Booking,
  s: Summary,
  format: Format,
  player: string,
  page: number,
) {
  const pages = sharePages(s, format);
  if (!Number.isInteger(page) || page < 0 || page >= pages)
    throw Error("Invalid share page");
  const rows = shareRows(s, page);
  const image = new Image();
  image.src = photo;
  const display = '"Barlow Condensed"',
    numeric = "Oswald",
    body = "Inter";
  await Promise.all([
    image.decode(),
    ...[
      "800 90px " + display,
      "700 60px " + display,
      "600 60px " + numeric,
      "600 40px " + body,
    ].map((f) => document.fonts.load(f)),
  ]);
  const canvas = document.createElement("canvas");
  const personal = format === "Player performance",
    top = format === "Top five";
  const w = (canvas.width = 1080),
    h = (canvas.height = personal ? 1920 : 1350);
  const c = canvas.getContext("2d")!;
  const cream = "#f5f7f3",
    green = "#b6e3a1",
    blue = "#9ddaf2";
  const scale = h / image.height;
  c.drawImage(
    image,
    w - image.width * scale + h * (personal ? 0.22 : 0.14),
    0,
    image.width * scale,
    h,
  );
  const shade = c.createLinearGradient(0, 0, w, 0);
  shade.addColorStop(0, "#061716eb");
  shade.addColorStop(0.64, "#06171699");
  shade.addColorStop(1, "#06171622");
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  const floor = c.createLinearGradient(0, 0, 0, h);
  floor.addColorStop(0, "#04161544");
  floor.addColorStop(0.3, "#04161500");
  floor.addColorStop(0.65, "#041615c9");
  floor.addColorStop(1, "#04161555");
  c.fillStyle = floor;
  c.fillRect(0, 0, w, h);
  function text(
    str: string,
    x: number,
    y: number,
    size: number,
    color = cream,
    max = w - x - 60,
    font = display,
    right = false,
  ) {
    c.font = (font === display ? 800 : 600) + " " + size + "px " + font;
    c.fillStyle = color;
    c.textAlign = right ? "right" : "left";
    c.fillText(str, x, y, max);
  }
  text("D Y N A S T Y", 64, 101, 45, cream, 600, body);
  const date = stamp(event);
  if (personal) {
    const p = s.board.find((p) => p.id === player);
    if (!p) throw Error("Choose a participant");
    text(date, 64, 203, 44, green, 920, body);
    const words = p.name.toUpperCase().split(" ");
    text(words[0], 60, 440, 190, cream, 890);
    text(words.slice(1).join(" "), 60, 623, 176, cream, 930);
    text(p.w + "W  " + p.l + "L", 55, 970, 218, blue, 945, numeric);
    text(percent(p) + " WIN RATE", 64, 1100, 93, green);
    text(String(p.best), 60, 1500, 245, cream, 740, numeric);
    text("LONGEST WIN STREAK", 64, 1610, 80, green);
    text(
      "THIS RUN  /  " + p.gp + " " + (p.gp === 1 ? "GAME" : "GAMES"),
      64,
      1790,
      51,
    );
  } else if (top) {
    text("TOP FIVE", 56, 326, 212, cream, 795);
    text(date, 64, 406, 44, blue, 940, body);
    text(
      "RANKED BY WINS" +
        (pages > 1
          ? "   /   TIES INCLUDED   ·   " + (page + 1) + " OF " + pages
          : ""),
      64,
      494,
      49,
      green,
    );
    for (const [i, label] of ["#", "PLAYER", "W–L", "WIN %"].entries())
      text(label, [64, 160, 755, 1010][i], 620, 49, green, 210, display, i > 1);
    rows.top.forEach((p, i) => {
      const y = 737 + i * 121;
      text(String(p.rank).padStart(2, "0"), 64, y, 66, blue, 80, numeric);
      text(p.name, 160, y, 55, cream, 430, body);
      text(recordText(p), 755, y, 65, cream, 146, numeric, true);
      text(percent(p), 1010, y, 65, cream, 225, numeric, true);
    });
  } else {
    const day = new Date(event.starts_at).toLocaleDateString("en-US", {
      weekday: "long",
      timeZone: zone,
    });
    text(day.toUpperCase() + " RUN", 56, 310, 165, cream, 958);
    text(date, 64, 398, 46, cream, 945, body);
    text(String(s.board.length), 62, 591, 139, blue, 155, numeric);
    text("PLAYERS", 230, 584, 72, cream, 255);
    text("/", 508, 580, 89, green);
    text(String(s.count), 591, 591, 139, blue, 165, numeric);
    text(s.count === 1 ? "GAME" : "GAMES", 780, 584, 72, cream, 235);
    if (pages > 1)
      text(page + 1 + " / " + pages, 1010, 101, 46, cream, 240, body, true);
    if (rows.records.length) {
      text(
        s.records.length ? "TEAM RECORDS" : "PLAYER RECORDS",
        64,
        701,
        56,
        green,
      );
      rows.records.forEach((r, i) => {
        text(r.name, 64, 772 + i * 70, 50, cream, 715, body);
        text(recordText(r), 1010, 772 + i * 70, 53, blue, 190, numeric, true);
      });
    }
    if (rows.leaders.length) {
      const y = rows.records.length ? 1068 : 730;
      text(
        "MOST WINS" +
          (s.leaders.length > 1 ? " · " + s.leaders.length + " TIED" : ""),
        64,
        y,
        54,
        green,
      );
      rows.leaders.forEach((leader, i) => {
        const baseline = y + 70 + i * 69;
        text(
          String(leader.rank).padStart(2, "0"),
          64,
          baseline,
          48,
          blue,
          68,
          numeric,
        );
        text(leader.name, 163, baseline, 50, cream, 665, body);
        text(leader.w + " W", 1010, baseline, 52, blue, 159, numeric, true);
      });
    }
  }
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(Error("Image unavailable"))),
      "image/png",
    ),
  );
}
