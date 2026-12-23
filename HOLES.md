# Where sallimmang got in the way

Written while building this: what I wanted, what I did instead, what it cost. Not a wish list. If I only thought of it, it isn't here.
Worst first.

**1. Somebody takes a field off the type over there, and nobody here is told.** Remove **Borrowed by** in the admin and every tool on
this shelf was suddenly free, ten of them in people's hands. The admin asks nothing, it can't know an app lives off that
field. An empty field comes as `null` and a removed one isn't there at all, so I check for that and show an error instead.
Found the difference by looking at an answer, the README doesn't say it.
*Cost: eight lines, and a wrong shelf until I tried it.*

**2. The token opens everything.** This needs to read two types and change two fields of one. It gets to read, change and delete all there is.
*Cost: a paragraph of warning in the README. Nothing I can do about it here.*
Half closed by [sallimmang#95](https://github.com/geumul/sallimmang/issues/95): a token now opens only the types ticked,
here **Person** and **Tool**. Inside those two it can still change any field and delete.

**3. "The fields an app fills in" is not a thing.** Whoever adds a drill in the admin gets asked **Borrowed by** and **Since** too, right
under the name. Pick somebody there and the shelf believes it.
*Cost: "leave those alone" in the README, which nobody reads twice.*

**4. No order by name.** Only numbers and dates sort. A shelf goes by name, so I fetch every tool there is and sort here.
*Cost: nothing at 40 tools, one request per 200. A shelf that wanted to show the first 50 of 5,000 couldn't.*

**5. A reference is only an id.** To show "Ana has it" I need Ana. One request per name, or everybody at once. I need everybody anyway
for "who are you", so that's what I do, on every page.
*Cost: one more request per 200 people. In the first try without that list it was 11 requests for a page with 10 tools out.*

**6. The README doesn't say how to tell "somebody saved in between" from any other refusal.** It's a 409. A program has to know, it's the
one refusal where you look again instead of giving up.
*Cost: I knew already, I've worked on sallimmang. A stranger has to make it happen once and look.*

## What just worked

- Two people press Take on the same drill in the same second: one has it, the other is told who. All I did was send the version along.
- Somebody who still has a saw can't be deleted, and the admin says which saw. I did nothing.
- Renaming a field's label over there changes nothing here.
- `types.json` on an empty sallimmang, first try.

## Expected it, didn't need it

- "Only the free ones" can't be asked, there's no filter for nothing in a field. The page shows them all, so it never came up.
- A page in the browser couldn't call the API itself, and with a token that opens everything I didn't want it to. Since
  geumul/sallimmang#122 it can, but only read. We write, so nothing changes here.
