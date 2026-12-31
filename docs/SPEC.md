# RepLog version 1

A gym tracker anyone can use, whatever their goal or split. Offline, no account, no AI.

## Features

| Feature | Status |
| --- | --- |
| Profile with goal type, goal weight and deadline | Built. Height is still to add |
| Plan built from a split template, editable | Built |
| Log sets, cardio, weight and body measurements | Built |
| Evening reminder that names only what is missing | Built, not yet tested on a phone |
| Progress screen with rule-based insights | Built |
| Food: a personal list to pick from each day, or "other" for a one-off that can be saved to the list | To build |
| Water: a tap counter | To build |
| Steps from Health Connect on Android | To build. Needs a development build, not Expo Go |
| Start and end photos for each exercise, available offline | To build. Image source to be decided, see below |
| Swap an exercise from the Today screen when a machine is taken | To build. Works from the Plan screen today |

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
| Meal entry | A food and an amount, so 300 g and 150 g of rice use the same food |

Reminders and insights have no tables. They are worked out from the daily entries.

Current gap: the plan is saved as a single value and overwritten on edit. It needs its own tables before people have real history.

## Stack

- React Native with Expo and TypeScript
- SQLite on the phone, no backend
- Tamagui for components and Reanimated for motion. The current screens use plain React Native and will be moved over

## Open question: exercise photos

free-exercise-db releases its exercise data into the public domain, but its README says not to assume the same for the images and to check who owns them before public use. This repo is public and the app may go on the Play Store, so the photos are not included until that is settled.
