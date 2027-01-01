import { Filter } from "bad-words";
import { writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const raw = Buffer.from(
  await (
    await fetch(
      "https://raw.githubusercontent.com/lorenbrichter/Words/f4976d6a6d34beb431dec8d4b443a138f4dc8bee/Words/en.txt",
    )
  ).arrayBuffer(),
);
if (
  createHash("sha256").update(raw).digest("hex") !==
  "b78af5ad2f66bed4e64fd48334af7d5620a91c45e7a578c084b9b72f9abcd5dd"
)
  throw Error("Dictionary mismatch");
const blocked = new Set(new Filter().list.map((w) => w.toLowerCase()));
const pattern =
  /fuck|porn|nigg|cunt|bitch|dildo|penis|vagina|puss(y|ies)|rape[sdr]?$|rapist|sex|cock|shit|fagg|whore|orgasm|slut|asshole|masturb|nazis?|hentai|blowjob|bastard|dick|erotic|incest|anal$/;
const words = [
  ...new Set(
    raw
      .toString()
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(
        (w) => /^[a-z]{1,32}$/.test(w) && !blocked.has(w) && !pattern.test(w),
      ),
  ),
].sort();
writeFileSync("public/words.txt", words.join("\n"));
console.log(words.length);
