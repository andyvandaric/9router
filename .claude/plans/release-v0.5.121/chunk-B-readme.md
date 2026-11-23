# Chunk B — README "Catatan Terbaru" block (additive only)

## Objective

Add one visible note to the fork README telling Indonesian-speaking users that
`v0.5.121-andyvandaric-patch` ships the Next.js security patch, and that
re-running the one-liner installer upgrades in place.

## The one hard rule

**Additive only.** `git diff --numstat README.md` must report `0` in the deleted
column. Every existing line — the ACS installer TIP box, the
AndyVandaric Custom Patches IMPORTANT box (items 1–7), the Mission NOTE box, the
i18n links, the badges — stays byte-identical. Do not reflow, reformat, renumber,
or "improve" anything that is already there.

## Where

Insert a new block between the closing `---` of the ACS installer TIP box
(currently line 33) and the `> [!IMPORTANT]` opener of the AndyVandaric Custom
Patches box (currently line 35). That is: after the `---`, one blank line, the
new block, one blank line, then the untouched `> [!IMPORTANT]` line.

## Content

Indonesian, matching the register of the surrounding fork sections — direct,
specific, no marketing adjectives. Use a `> [!NOTE]` alert box with a level-3
heading, the same shape the Mission NOTE box uses:

```
> [!NOTE]
> ### 🛡️ Catatan Terbaru — v0.5.121 (2026-11-20)
> **Next.js 16.4.3 → 16.4.6.** Rilis ini menutup security advisory Next.js yang selama ini membuat build produksi gagal dan — yang lebih penting — yang **masih ikut terbawa** di tarball `9router-latest.tgz` versi sebelumnya (`package/app/node_modules/next` = 16.4.3). Artinya semua instalasi yang dipasang lewat one-liner di atas ikut membawa versi rentan sampai rilis ini keluar.
>
> **Yang perlu Anda lakukan:** jalankan ulang one-liner installer di atas. Installer akan menghentikan service, memasang versi baru, dan menyalakan ulang — data dan database Anda di `~/.9router` tidak disentuh.
>
> Catatan teknis: `eslint-config-next` dan `@next/third-parties` ikut naik ke 16.4.6; ini patch bump di major yang sama, tanpa codemod dan tanpa perubahan source. `agentUpgrade: "security"` sengaja **tidak** dipin di `next.config.mjs` karena Next sudah memakai nilai itu sebagai default sejak 16.4.3 — mem-pin-nya hanya baris tanpa efek.
```

## Forbidden

- Do not touch the two pinned-patch README commands' surrounding prose.
- Do not add a changelog link the repo does not have.
- Do not touch any file other than `README.md`.
- Do not commit, tag, or push.

## Verification

1. `git diff --numstat README.md` → first column > 0, second column exactly `0`.
2. `git diff README.md` → every added line starts with `+`; no `-` lines at all.
3. `git status --porcelain` → `README.md` must appear as modified. Other entries
   may also appear (a version bump and CHANGELOG edit are running concurrently in
   another chunk, plus pre-existing untracked files at the repo root). Leave all
   of them strictly alone — do not stage, revert, or edit them. Prove your own
   footprint with `git diff --numstat README.md` only.
4. Report the diff verbatim.
