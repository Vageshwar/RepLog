# RepLog

A simple gym tracker for Android and iOS. Pick a goal and a split, get a week of training, log it, and see what to change next.

No account, no server and no AI. Everything is stored on the phone, and the insights are plain rules you can read in the code.

## What works today

- **Setup:** goal (strength, lean muscle, fat loss), split (push/pull/legs, one muscle a day, upper/lower, full body) and equipment
- **Plan:** a generated week you can edit, with 777 exercises to swap in or add
- **Today:** log sets, cardio and measurements
- **Insights:** when to add weight, stalled lifts, flat or too-fast weight change, projected goal date, missed muscles
- **Reminder:** one evening notification that names only what is missing. Each measurement has its own schedule.

## Install it

On an Android phone, download the APK from [the latest release](https://github.com/Vageshwar/RepLog/releases/latest) and open it. Android will ask you to allow installs from your browser.

Every push to `main` is built and tested on an Android emulator, including the evening reminder. To publish a new release, raise `version` in `app.json` and push.

## Run it

```sh
npm install
npx expo start
```

Scan the QR code with Expo Go. `npm test`, `npm run typecheck` and `npx expo lint` check the code.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/domain` | Plan generator, insight rules and reminder logic. Plain TypeScript with tests, no React |
| `src/db` | SQLite schema, migrations and the app store |
| `src/app` | Screens (Expo Router) |
| `src/data` | Exercise library, rebuilt with `npm run build:exercises` |

Reminder text is scheduled up to a week ahead and replanned after every log, because a phone can't run app code at the moment a local notification fires.

## Next

See [the version 1 spec](docs/SPEC.md) for what is agreed and what is left. Also on the list:

- Edit sets, reps and cardio minutes in the plan
- Log or correct a past day
- Share a plan with someone else
- Export and import data as a backup
- Pounds as well as kilos

## Credits

Exercise data comes from [free-exercise-db](https://github.com/yuhonas/free-exercise-db), released into the public domain. Its images are not included.

RepLog gives general training information, not medical advice.
