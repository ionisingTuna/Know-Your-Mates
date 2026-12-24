# Know Your Friends

KnowYou is a browser app for tracking how well you know your friends.

[Open KnowYou](https://know-your-mates.lovable.app/)

https://github.com/user-attachments/assets/f8e7e97f-1c3a-4d4d-9805-62cfd9572470

▶️ [Watch the promo video](https://github.com/ionisingTuna/Know-Your-Mates/releases/download/v0.1.0/know-your-mates.mp4)

## Screenshots

![KnowYou’s public landing page with a built-in sample multiple-choice question](./sample-quiz-question.png)

The built-in example shows how a friendship quiz looks.

## Development

You need Node.js and npm ([install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating)).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```


## Code architecture

```mermaid
flowchart TD
    App["TanStack Start: home route"] --> Build["Build a quiz from prompts and answer choices"]
    Build --> Save["Persist the quiz on this device"]
    Save --> Quiz["Play the quiz and record answers"]
    Quiz --> Score["Display score and progress"]
```

## Local setup

```mermaid
flowchart TD
    Repo["Clone with Node.js and npm installed"] --> Install["npm install"]
    Install --> Dev["npm run dev"]
    Dev --> Browse["Open the dev URL and build a test quiz"]
```
