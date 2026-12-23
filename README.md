# durebak

두레박, the bucket at a shared well. Goes down, comes back up, next person.

A shelf for tools people share: what's there, who has the rest and since when. One page, two buttons, no accounts. The tools
and the people live in [sallimmang](https://github.com/geumul/sallimmang), so that's where you add them.

It's for a place where people trust each other. There's no password: whoever can open the page picks a name and can take
things under it. They can also bring back what somebody else has.

## Quickstart

**1. Start sallimmang.** Do steps 1 to 3 of [its README](https://github.com/geumul/sallimmang#quickstart) and leave it
running.

**2. Get durebak.** In a second terminal:

```
git clone https://github.com/geumul/durebak.git
cd durebak
```

Nothing to install, it only needs the Node you already have.

**3. Load the types.** Open <http://127.0.0.1:3000/admin>, log in, choose **Load types from a file**, pick `types.json` from the
`durebak` folder, press **See what it changes**, then **Load**. You now have a Person and a Tool. If that sallimmang had a
`person` or `tool` before, read what it says it will change before you press **Load**.

**4. Add who and what.** Choose **Person**, **Add an entry**, and add everybody. Then the same under **Tool**, just the name.
Leave **Borrowed by** and **Since** alone, the shelf fills those in.

**5. Make a token.** Choose **Tokens**, name it `durebak`, pick **Read and write**, tick **Person** and **Tool**, press **Make token**
and copy it. It's shown once.

**6. Start it,** with your token pasted in.

Mac and Linux:

```
SALLIMMANG_TOKEN=paste-it-here npm start
```

Windows, in PowerShell:

```
$env:SALLIMMANG_TOKEN='paste-it-here'; npm start
```

Open <http://127.0.0.1:4000>, say who you are, take something.

## Settings

| Setting | Without it | What it does |
| --- | --- | --- |
| `SALLIMMANG_TOKEN` | doesn't start | A read and write token from your sallimmang. |
| `SALLIMMANG_URL` | `http://127.0.0.1:3000` | Where your sallimmang is. |
| `PORT` | `4000` | The port it listens on. |
| `DUREBAK_HOST` | `127.0.0.1` | Who can reach it. As it is, only this machine. `0.0.0.0` is every machine that can reach yours, and then everybody there can take any tool, and bring back any tool, also one somebody else took. |

The token can read, change and delete people and tools, and nothing of your other types. It stays on the server and never
gets to the browser, but don't leave it lying around. A token that says `every type, also ones added later` on sallimmang's **Tokens** page was
made before you could tick types: make a new one as in step 5, then delete the old one.

"Since" is the day it was on the machine durebak runs on.

If the page says it can't get the shelf, the last line in the terminal says why.

## Where sallimmang got in the way

That's what this was built to find out. It's in [HOLES.md](HOLES.md).

Built by [geumul](https://github.com/geumul/byeori).

## License

[MIT](LICENSE).
