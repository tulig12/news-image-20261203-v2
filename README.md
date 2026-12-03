# The World Today — v2

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/tulig12/news-image-20261203-v2/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard)
[![reward](https://make.fun/badge/news-image-20261203/tulig12/news-image-20261203-v2/reward.svg)](https://make.fun/bounty/news-image-20261203)

One image that sums up Thursday 3 December 2026's world news — drawn entirely
in code. A revision of the submitted v1 ("The World Today"), rebuilt from the
afternoon's news.

## What it shows

- **Hero — KIM LEAVES BEIJING.** The summit outcome, published 3 December:
  Kim Jong Un closes his first state visit to China in 15 years. Xi pledges
  closer party ties; denuclearisation is absent from both sides' statements.
- **12 drawn panels**, all anchored on 3 December: the Kyiv mall strike
  (4 killed, 7 hurt), the Houthi missile debris over Riyadh (4 hurt), the
  Nizhnekamsk drone raid, Russia's claim of two cargo ships hit near Odesa,
  9 hurt in Kharkiv, Nvidia's Jensen Huang before the US Senate, the LA
  floods (3 dead, 100+ rescues), India's Rajya Sabha vote on the 850-seat
  plan, Bennett's veto narrowing Eisenkot's path, Rubio's Sudan ceasefire
  call, oil near $96, and the World Chess Championship at halfway.
- **World map** with pins, **market strip** (Sensex, Nifty, Brent),
  **day-part timeline** (overnight / morning / midday / afternoon / evening),
  and **33 more stories in brief** — 46 stories, 12+ regions, 13 drawn
  scenes in total.
- Stories first reported earlier in the week are marked with their date.
  Claims by governments and armies are attributed in the text.

## How it is made

`main.ts` (Node 22, standard library only) draws a 1024×1024 PNG with a
hand-written PNG encoder (zlib deflate) and a built-in 5×7 stroke font.
No network, no installed packages, no clock, no randomness — two runs
produce a byte-identical file.

## Run

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/entry.png — 1024x1024, under 1 MiB, deterministic
```

Built for the [make.fun](https://make.fun) bounty
[news-image-20261203](https://make.fun/bounty/news-image-20261203)
— "Sum up 3 December's world news in one image".
