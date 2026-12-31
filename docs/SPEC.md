# RepLog version 1

A gym tracker anyone can use, whatever their goal or split. Offline, no account, no AI.

## Features

| Feature | Status |
| --- | --- |
| Profile with height, goal type, goal weight and deadline | Built |
| Plan built from a split template, editable | Built |
| Log sets, cardio, weight and body measurements, for today or an earlier day | Built |
| Swap an exercise from the Today screen when a machine is taken | Built |
| Food: a personal list to pick from each day, or "something else" for a one-off that can be saved to the list | Built |
| Water: a tap counter | Built |
| Steps | Typed in for now. Reading them from Health Connect is to build |
| See how an exercise looks | Built as an image search. Needs signal |
| Evening reminder that names only what is missing | Built |
| Progress screen with rule-based insights | Built |
| Backup to a file and restore | Built |
| Tamagui and Reanimated for a more polished look | To build |

Later: sharing a plan, AI, social features.

## Data model

| Data | Rules |
| --- | --- |
| Profile | One per install: height, goal type, goal weight, deadline |
| Exercise | Shared read-only library with muscle and equipment |
| Plan | One active plan. Old plans are kept, so past progress still makes sense after a change of split |
| Plan day | Ordered exercises with target sets and reps |
| Daily entries | Keyed by date: sets, cardio, measurements, water, steps, meals |
| Food | The user's own list. Calories and protein per unit, such as per 100 g |
| Meal entry | A food and an amount, so 300 g and 150 g of rice use the same food. Calories and protein are copied in, so changing a food never rewrites past days |
| Swap | A stand-in exercise for one day |

Reminders and insights have no tables. They are worked out from the daily entries.

Each plan edit is stored with the date it starts from. A day always shows the plan that applied then.

## Stack

- React Native with Expo and TypeScript
- SQLite on the phone, no backend
- Tamagui for components and Reanimated for motion. The current screens use plain React Native and will be moved over

## Exercise photos

free-exercise-db releases its exercise data into the public domain, but its README says not to assume the same for the images. This repo is public and the app may go on the Play Store, so the photos are not included. "Show me" opens an image search instead.

## Before the Play Store

- Releases are signed with the public Android debug key, which is fine for installing directly but not for the Play Store. A private signing key is needed. Changing the key means uninstalling, so save a backup first
- App icon, privacy policy and store listing
- Closed testing, if the developer account requires it
