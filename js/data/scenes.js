// 5 girls × 3 moods (cold, friendly, crush) × 3 unique situations = 45 scenes.
// Each situation has 3 choices: quality "great" (+18), "okay" (+8), "bad" (-10).
// Choice order is always shuffled at runtime.

export const SCENES = {
  ananya: {
    cold: [
      {
        prompt: "Ananya sits alone near the library window, underlining passages in a worn novel. She barely glances up as you stop by.",
        choices: [
          {
            quality: "great",
            text: "Sorry to interrupt — I noticed your notes in the margins. Are you studying it for class or just enjoying it?",
            reply: "Both, actually. Not many people ask the difference. What were you looking for in this aisle?",
          },
          {
            quality: "okay",
            text: "Hey, is the seat across from you free? I promise I'll be quiet.",
            reply: "Sure. Just don't put your bag on the stack of reserve books.",
          },
          {
            quality: "bad",
            text: "That's a pretty short book. I finished War and Peace over a single weekend.",
            reply: "Good for you. I prefer reading slowly enough to actually remember it.",
          },
        ],
      },
      {
        prompt: "At the campus café, Ananya is waiting for black coffee while juggling two heavy anthologies.",
        choices: [
          {
            quality: "great",
            text: "That looks like a lot to carry. Want me to hold the table while you grab your cup?",
            reply: "Oh... thank you. That would actually save me from dropping the poetry volume again.",
          },
          {
            quality: "okay",
            text: "Long reading week?",
            reply: "Pretty much. Two papers due Friday.",
          },
          {
            quality: "bad",
            text: "You know, summaries online take like five minutes. Why read all that?",
            reply: "Because I'm here to learn, not just pass with shortcuts. Excuse me, that's my coffee.",
          },
        ],
      },
      {
        prompt: "It starts drizzling outside the humanities building. Ananya tucks her tote bag under her jacket, looking guarded.",
        choices: [
          {
            quality: "great",
            text: "No rush — the rain usually clears in ten minutes. I'm waiting it out too if you want quiet company.",
            reply: "I can manage ten minutes. Thanks for not making it a big deal.",
          },
          {
            quality: "okay",
            text: "Wild weather today, huh?",
            reply: "Yeah. Classic monsoon timing right after class.",
          },
          {
            quality: "bad",
            text: "I've got a shortcut to the hostel — I basically know every corner of this campus better than anyone.",
            reply: "Okay, great. I'll just stay under the awning, thanks.",
          },
        ],
      },
    ],
    friendly: [
      {
        prompt: "Ananya waves you over to her corner table and slides a spare bookmark across.",
        choices: [
          {
            quality: "great",
            text: "That essay you mentioned last time stuck with me. What part made you disagree with the author?",
            reply: "Wait, you actually thought about it? I loved her setup, just not the ending. What did you make of the narrator?",
          },
          {
            quality: "okay",
            text: "How's the paper coming along today?",
            reply: "Better than yesterday! Still stuck on my conclusion, though. How's your week looking?",
          },
          {
            quality: "bad",
            text: "I skimmed a paragraph and honestly I think I could've written a sharper version.",
            reply: "Right... well, I guess the rest of us need a little more patience with the text.",
          },
        ],
      },
      {
        prompt: "You bump into Ananya at the campus bookstore, comparing two editions of the same short-story collection.",
        choices: [
          {
            quality: "great",
            text: "Take your time choosing — I'm curious what you look for first. Translation, cover, or the first sentence?",
            reply: "Always the first sentence! If it feels rushed, I put it back. How do you pick what to read?",
          },
          {
            quality: "okay",
            text: "The clothbound one looks sturdier if you carry it around a lot.",
            reply: "Fair point — my backpack destroys paperbacks. Do you usually read physical copies too?",
          },
          {
            quality: "bad",
            text: "Just grab the expensive one. People respect a good shelf aesthetic.",
            reply: "I don't really buy books to impress people walking past my room.",
          },
        ],
      },
      {
        prompt: "After a seminar, Ananya smiles faintly while packing up her fountain pen.",
        choices: [
          {
            quality: "great",
            text: "You stayed quiet during the debate, so I'm guessing you had the sharpest point of anyone in the room. What were you thinking?",
            reply: "Haha, caught me. I just hate interrupting loud rooms. Honestly, I think everyone missed the timeline — want to hear my theory?",
          },
          {
            quality: "okay",
            text: "That discussion ran way longer than I expected.",
            reply: "True, though at least it wasn't boring. Did you agree with the professor?",
          },
          {
            quality: "bad",
            text: "Did you see how I handled that question? Pretty sure the whole class was taking notes.",
            reply: "Uh-huh. I was mostly trying to finish my own notes.",
          },
        ],
      },
    ],
    crush: [
      {
        prompt: "Ananya saved you the sunny seat by the library window and placed two paper cups of masala chai on the desk.",
        choices: [
          {
            quality: "great",
            text: "You saved me a seat and chai? I should probably return the favor — what's one thing you'd rather talk about than coursework today?",
            reply: "Honestly? I just liked the quiet with you. Though if we're skipping coursework, tell me your most ridiculous childhood daydream.",
          },
          {
            quality: "okay",
            text: "Thanks for the chai, Ananya. You always find the best spots.",
            reply: "Anytime. It's nice sharing the quiet corner with someone who actually appreciates it.",
          },
          {
            quality: "bad",
            text: "I usually win over people pretty fast, so saving me a seat is a smart move.",
            reply: "Oh... okay. I didn't realize we were keeping score.",
          },
        ],
      },
      {
        prompt: "She hands you a dog-eared novel with a sticky note inside that reads: 'Read page 42 when you have a slow evening.'",
        choices: [
          {
            quality: "great",
            text: "I'm going to read it tonight, slowly — and then I want to hear why that page matters to you.",
            reply: "Deal. Fair warning, I might blush a little when you actually ask me about it.",
          },
          {
            quality: "okay",
            text: "I'll definitely give it a look this weekend. Thanks!",
            reply: "Good. No rushing it, okay?",
          },
          {
            quality: "bad",
            text: "I'll knock out the whole book by midnight and drop a review in the group chat.",
            reply: "Please don't put it in the group chat. That kind of ruins the point.",
          },
        ],
      },
      {
        prompt: "Walking past the quad at dusk, Ananya slows her pace to stay beside you.",
        choices: [
          {
            quality: "great",
            text: "I used to get really nervous starting conversations, but talking with you feels easy because I don't have to perform.",
            reply: "That's the nicest thing anyone's said to me all semester. You never have to perform around me.",
          },
          {
            quality: "okay",
            text: "The campus looks way calmer at this hour, doesn't it?",
            reply: "It really does. I'm glad I didn't rush back to the dorm right away.",
          },
          {
            quality: "bad",
            text: "Everyone stares when I walk through the quad, so I'm used to the spotlight.",
            reply: "I think they're just heading to dinner... anyway, I should head in.",
          },
        ],
      },
    ],
  },

  riya: {
    cold: [
      {
        prompt: "Riya is stretching near the campus track, checking her stopwatch between warm-up laps.",
        choices: [
          {
            quality: "great",
            text: "You've got serious pace today! Mind if I jog a slow lap and admit right away I can't keep up?",
            reply: "Ha, honesty right out of the gate. Alright, join the warm-up — no quitting halfway.",
          },
          {
            quality: "okay",
            text: "Hey, training for the inter-college meet?",
            reply: "Yeah, three weeks out. Gotta shave half a second.",
          },
          {
            quality: "bad",
            text: "I'd run with you, except my shoes are weird, my knee's acting up, and I didn't sleep well.",
            reply: "That's three excuses before you even tied your laces. Pass.",
          },
        ],
      },
      {
        prompt: "At the gym water fountain, Riya wipes sweat from her forehead and looks dead serious.",
        choices: [
          {
            quality: "great",
            text: "That last set looked intense. What keeps you pushing when you're already tired?",
            reply: "Knowing I'd regret cutting corners later. Respect that you noticed the last rep.",
          },
          {
            quality: "okay",
            text: "Busy morning in here, huh?",
            reply: "Always before 8. Best time if you actually want a rack.",
          },
          {
            quality: "bad",
            text: "Working out this early seems pointless. I'll start next Monday when my schedule calms down.",
            reply: "Everyone says next Monday. Never actually see them here.",
          },
        ],
      },
      {
        prompt: "Riya drops a stack of relay batons while rushing across the courtyard. She snaps a glance at you.",
        choices: [
          {
            quality: "great",
            text: "I've got the far ones — let's clear this fast before coach spots us!",
            reply: "Nice hustle! Thanks, seriously. You've got good reflexes.",
          },
          {
            quality: "okay",
            text: "Need a hand with those?",
            reply: "Yeah, grab the yellow one by the bench.",
          },
          {
            quality: "bad",
            text: "Oof, I would help, but I'm carrying this coffee and it's kinda tricky.",
            reply: "Sure. Wouldn't want you to spill anything.",
          },
        ],
      },
    ],
    friendly: [
      {
        prompt: "Riya jogs over after practice with a grin, tossing you a spare sports bottle.",
        choices: [
          {
            quality: "great",
            text: "Honestly, I was intimidated to say hi at first — your energy is contagious. How do you stay so pumped every day?",
            reply: "Whoa, appreciate the straight talk! Honestly, half the time I just start moving before my brain complains. What gets you out the door?",
          },
          {
            quality: "okay",
            text: "Looks like practice went well today!",
            reply: "Not bad! Shaved a tenth off my split. How's your energy holding up?",
          },
          {
            quality: "bad",
            text: "I almost went to the gym too, it's just the weather threw off my vibe.",
            reply: "The weather? It's literally sunny and 24 degrees.",
          },
        ],
      },
      {
        prompt: "At the canteen, Riya is debating between two protein bowls and laughing at the menu descriptions.",
        choices: [
          {
            quality: "great",
            text: "Split the decision with me — grab the spicy one, I'll take the mild, and we'll give an honest verdict!",
            reply: "Now that's a solid game plan! No hedging — tell me which one wins, deal?",
          },
          {
            quality: "okay",
            text: "The peanut butter smoothie here is pretty decent too.",
            reply: "Ooh, good call. Have you tried adding banana to it?",
          },
          {
            quality: "bad",
            text: "I'd eat healthier, I just never have time to think about meals.",
            reply: "You've got time to scroll waiting in line, just saying.",
          },
        ],
      },
      {
        prompt: "She challenges you to a quick stair sprint up to the third-floor lecture hall.",
        choices: [
          {
            quality: "great",
            text: "You're probably going to smoke me, so let's go! Winner picks the coffee spot after.",
            reply: "YES! That's the spirit I like! On three — what's your go-to coffee if you somehow win?",
          },
          {
            quality: "okay",
            text: "Alright, but I'm taking the stairs at a steady jog.",
            reply: "Fair enough — at least you didn't duck it. Ready?",
          },
          {
            quality: "bad",
            text: "Nah, my backpack is too heavy today and the elevator's literally right there.",
            reply: "Alright, see you at the top in five business days.",
          },
        ],
      },
    ],
    crush: [
      {
        prompt: "Riya finishes her cooldown lap and beams the second she spots you on the bleachers.",
        choices: [
          {
            quality: "great",
            text: "Watching you chase your goals makes me want to stop hesitating and just show up too — starting with coming to cheer you on.",
            reply: "Stop, you're gonna make me miss my next split! Seriously, seeing you there gives me an extra gear.",
          },
          {
            quality: "okay",
            text: "You crushed those laps today. Want some water?",
            reply: "Thanks! I was kinda hoping you'd swing by after practice.",
          },
          {
            quality: "bad",
            text: "I would've cheered louder, I just lost my voice thinking about my assignment.",
            reply: "Right... anyway, I've gotta hit the locker room.",
          },
        ],
      },
      {
        prompt: "She playfully nudges your shoulder after class. 'Okay, real talk — why did you walk all the way across campus just to talk to me?'",
        choices: [
          {
            quality: "great",
            text: "No excuse, just the truth: talking to you is the best part of my day.",
            reply: "Well, damn — straight to the finish line. Same here, actually.",
          },
          {
            quality: "okay",
            text: "I wanted to see how your morning run went!",
            reply: "Aww, you remembered! It went great, especially now.",
          },
          {
            quality: "bad",
            text: "Oh, I was just passing through looking for someone else and saw you.",
            reply: "Cool. Guess I'll let you get back to looking.",
          },
        ],
      },
      {
        prompt: "At the weekend fun run booth, Riya holds up two bibs with a bright, teasing smile.",
        choices: [
          {
            quality: "great",
            text: "Sign me up! I'll probably finish behind you, and I'm totally okay with that view.",
            reply: "Smooth AND brave! Deal — I'll wait at the finish line with two smoothies.",
          },
          {
            quality: "okay",
            text: "5K? I'm down to give it a shot with you.",
            reply: "Awesome! It'll be way more fun running it together.",
          },
          {
            quality: "bad",
            text: "Early Saturday? My alarm clock hates me, so maybe next year.",
            reply: "Ha, figured. I'll find someone else to race.",
          },
        ],
      },
    ],
  },

  meera: {
    cold: [
      {
        prompt: "Meera sits under the banyan tree with a watercolor tin open, frowning slightly at her page.",
        choices: [
          {
            quality: "great",
            text: "The shadow under that bench looks almost violet the way you painted it. Did you mean for it to feel cooler than the sky?",
            reply: "Wait... yes, actually. Most people don't look past the trees. You've got good eyes.",
          },
          {
            quality: "okay",
            text: "Hey, are you painting the quad?",
            reply: "Trying to. The light keeps shifting on me.",
          },
          {
            quality: "bad",
            text: "Wow, that's a really nice painting! You're so talented.",
            reply: "Thanks... I guess.",
          },
        ],
      },
      {
        prompt: "In the hallway by the studio, Meera is taping up an abstract collage that looks like torn train tickets.",
        choices: [
          {
            quality: "great",
            text: "Those old ticket stubs make it feel like a map of someone's week. Where's the furthest one from?",
            reply: "Good catch — that faded blue one is from a 2 AM train home. I'm glad it reads like a story.",
          },
          {
            quality: "okay",
            text: "Setting up for the student show?",
            reply: "Yeah, deadline's tomorrow morning.",
          },
          {
            quality: "bad",
            text: "Cool aesthetic! Very Pinterest.",
            reply: "Ouch. That's the exact opposite of what I was going for.",
          },
        ],
      },
      {
        prompt: "Meera is squinting at a blank canvas in the sunlit studio, paintbrush tucked behind her ear.",
        choices: [
          {
            quality: "great",
            text: "Blank canvas stare-down? If you had to paint the weirdest sound you heard today, what color would it be?",
            reply: "Oh, I like that question. Probably burnt orange — like the squeaky hinge on the studio door.",
          },
          {
            quality: "okay",
            text: "Working on something new?",
            reply: "Trying to decide where to start.",
          },
          {
            quality: "bad",
            text: "You're super creative, you'll just make something pretty like always.",
            reply: "'Pretty' is kinda boring, honestly.",
          },
        ],
      },
    ],
    friendly: [
      {
        prompt: "Meera beckons you over to look at two different sketches of the campus courtyard.",
        choices: [
          {
            quality: "great",
            text: "The messy one feels way more alive — like you caught the wind right before everyone rushed to class.",
            reply: "YES! Thank you! Everyone tells me to clean it up, so it's refreshing to hear that. Do you ever sketch or make stuff?",
          },
          {
            quality: "okay",
            text: "The left one has really nice balance.",
            reply: "Hmm, true, it's safer. Which one would you hang on your wall?",
          },
          {
            quality: "bad",
            text: "Both are amazing! You could totally sell prints on Instagram.",
            reply: "Haha, I'm not asking for a business plan, just an honest eye.",
          },
        ],
      },
      {
        prompt: "At the tea stall, Meera tilts her head watching steam curl off her cup.",
        choices: [
          {
            quality: "great",
            text: "If our campus had a color palette right now, what's the one shade you'd ban forever?",
            reply: "Hands down that depressing fluorescent grey in the exam hall! Okay, your turn — what color would you add?",
          },
          {
            quality: "okay",
            text: "Are you sketching ideas between classes?",
            reply: "Always. My notes have more doodles than words. What do you do during boring lectures?",
          },
          {
            quality: "bad",
            text: "You look really pretty when you stare at tea like that.",
            reply: "Okay, that sounded straight out of a greeting card.",
          },
        ],
      },
      {
        prompt: "Meera shows you a small clay mug she made at the weekend workshop — slightly lopsided, bright teal glaze.",
        choices: [
          {
            quality: "great",
            text: "It looks like it's leaning in to listen to gossip. I'd pick that over a factory mug any day.",
            reply: "Oh my god, I'm naming it 'The Listener' now! What's your favorite imperfect thing you own?",
          },
          {
            quality: "okay",
            text: "The teal glaze turned out super vibrant.",
            reply: "Right? I wasn't sure after the kiln. Have you ever tried pottery?",
          },
          {
            quality: "bad",
            text: "It's so cute! Really great job for a beginner.",
            reply: "I didn't ask for a gold star, just sharing it.",
          },
        ],
      },
    ],
    crush: [
      {
        prompt: "Meera flips open her sketchbook and shows you a quick, warm ink doodle of you holding a coffee cup.",
        choices: [
          {
            quality: "great",
            text: "You even got my nervous little cup-hold right. Honestly, being noticed like that is way cooler than any compliment.",
            reply: "I only sketch things I really want to remember. Don't move, I'm adding the smile you're making right now.",
          },
          {
            quality: "okay",
            text: "Wait, that actually looks a lot like me! Thank you.",
            reply: "You're easier to draw than you think. Maybe you'll let me do a proper portrait sometime.",
          },
          {
            quality: "bad",
            text: "Nice drawing! You're the most talented artist ever.",
            reply: "You know me better than to give me a line that generic.",
          },
        ],
      },
      {
        prompt: "She sits beside you on the rooftop terrace just before sunset, watching the sky turn apricot.",
        choices: [
          {
            quality: "great",
            text: "Do you ever get that feeling where a normal evening suddenly feels like a scene you'd want to paint?",
            reply: "Right now, yeah. Funny how a good person sitting next to you changes the whole light.",
          },
          {
            quality: "okay",
            text: "The colors up here are unreal tonight.",
            reply: "I'm glad I told you to come up. Way better than scrolling in the dorm.",
          },
          {
            quality: "bad",
            text: "Pretty sunset, almost as pretty as you.",
            reply: "Please retire that line immediately. It hurts my soul a little.",
          },
        ],
      },
      {
        prompt: "Meera offers you one earbud from her playlist while mixing paints after hours.",
        choices: [
          {
            quality: "great",
            text: "Whoa, this track sounds like riding a bicycle through rain at midnight. How do you find songs like this?",
            reply: "Okay, I officially adore your brain. I'm making you a playlist tonight — no generic hits allowed.",
          },
          {
            quality: "okay",
            text: "This is really chill! Great painting vibe.",
            reply: "Right? Glad you didn't hate my weird indie picks.",
          },
          {
            quality: "bad",
            text: "Oh cool, it's just like the stuff on the Top 40.",
            reply: "Did you just call this Top 40? Hand me back my earbud.",
          },
        ],
      },
    ],
  },

  kavya: {
    cold: [
      {
        prompt: "Kavya stares at a wall of red terminal errors in the CS lab, tapping her pen rapidly.",
        choices: [
          {
            quality: "great",
            text: "Ah, the classic 'it worked five minutes ago' horror movie. I won't pretend I can fix it — want moral support or a bad joke?",
            reply: "Ha! Definitely a bad joke. Bonus points for not saying 'have you tried restarting it.'",
          },
          {
            quality: "okay",
            text: "Looks like a rough bug. Long night?",
            reply: "Only since 9 AM. Missing semicolon energy.",
          },
          {
            quality: "bad",
            text: "Oh yeah, that looks like a classic kernel-level async pointer leak. Pretty easy fix.",
            reply: "This is literally a CSS centering bug. Please stop talking.",
          },
        ],
      },
      {
        prompt: "Kavya is standing by the vending machine, debating between cold coffee and salted chips.",
        choices: [
          {
            quality: "great",
            text: "Tough trade-off: jittery focus or salty regret. Which one wins during debugging?",
            reply: "Usually both, followed by a nap. Okay, coffee first.",
          },
          {
            quality: "okay",
            text: "The coffee in row B is actually alright.",
            reply: "Noted. Anything's better than the lab kettle.",
          },
          {
            quality: "bad",
            text: "I actually built a vending machine optimizer with neural nets last week.",
            reply: "Sure you did. I'm just trying to buy chips.",
          },
        ],
      },
      {
        prompt: "She closes her laptop after a group project meeting, clearly annoyed.",
        choices: [
          {
            quality: "great",
            text: "Let me guess: someone pushed straight to main right before the demo?",
            reply: "Worse — they renamed the folder 'final_final_v2'. Finally someone who understands my pain.",
          },
          {
            quality: "okay",
            text: "Group projects are the worst sometimes.",
            reply: "Truly. Always ends up being two people doing everything.",
          },
          {
            quality: "bad",
            text: "That's why I just write everything in pure binary so no one can break it.",
            reply: "Okay, goodbye.",
          },
        ],
      },
    ],
    friendly: [
      {
        prompt: "Kavya waves you over in the lab, pointing at a weird side-project game running on her screen.",
        choices: [
          {
            quality: "great",
            text: "No idea how you made that physics work, and I'm honestly curious — what broke first when you built it?",
            reply: "Oh man, the character flew straight into orbit on frame two! Love that you actually ask about the chaos. Want to playtest it?",
          },
          {
            quality: "okay",
            text: "Whoa, you made that from scratch? Looks fun!",
            reply: "Thanks! It's mostly held together by duct tape and coffee. What kind of games do you like?",
          },
          {
            quality: "bad",
            text: "Nice, I'd refactor that loop with a blockchain microservice in ten minutes.",
            reply: "I physically cringed just hearing those words together.",
          },
        ],
      },
      {
        prompt: "During lunch, Kavya asks if you've ever pulled an all-nighter for a terrible idea.",
        choices: [
          {
            quality: "great",
            text: "Once stayed up till 4 AM organizing my music library by color instead of studying. Totally worth it — what's yours?",
            reply: "Iconic behavior! Mine was coding a script that texted me 'drink water' every 30 seconds until my phone froze.",
          },
          {
            quality: "okay",
            text: "Yeah, usually right before a deadline when I suddenly get motivated.",
            reply: "Midnight panic is the strongest productivity tool on Earth. What class got you worst?",
          },
          {
            quality: "bad",
            text: "Never, my workflow is basically 10x optimized at all times.",
            reply: "Ugh, you sound like a LinkedIn post right now.",
          },
        ],
      },
      {
        prompt: "She shows you a meme on her phone about tabs versus spaces and grins.",
        choices: [
          {
            quality: "great",
            text: "Confession: I don't even have a strong opinion on that, I just love watching smart people lose their minds over it.",
            reply: "Haha, honestly the healthiest take I've heard all year! Wait till you hear my rant about light mode.",
          },
          {
            quality: "okay",
            text: "Tabs for life, obviously.",
            reply: "Bold answer! Good thing I'm in a forgiving mood today.",
          },
          {
            quality: "bad",
            text: "I only use notepad++ with zero indentation because I'm hardcore.",
            reply: "That's not hardcore, that's a cry for help.",
          },
        ],
      },
    ],
    crush: [
      {
        prompt: "Kavya pushes her chair back from a finished project and smiles warmly at you.",
        choices: [
          {
            quality: "great",
            text: "Full honesty: I came to the lab hoping to find you, not a free computer. Still want to pretend I'm here for homework?",
            reply: "100% busted — and honestly, best bug in my schedule all week. Let's ditch the lab and grab noodles.",
          },
          {
            quality: "okay",
            text: "Congrats on shipping it! You look relieved.",
            reply: "I really am. Wanna celebrate with a coffee walk?",
          },
          {
            quality: "bad",
            text: "Pretty sure my aura helped your code compile faster.",
            reply: "If it ever compiles because of 'aura', I'm switching majors.",
          },
        ],
      },
      {
        prompt: "She sends you a tiny joke text while you're sitting across the table in the library: 'Runtime error: distracted by cute company.'",
        choices: [
          {
            quality: "great",
            text: "Reply: 'Please don't patch that bug — I'm really enjoying it.'",
            reply: "She hides a laugh behind her notebook. 'Fine. Marking it as a permanent feature.'",
          },
          {
            quality: "okay",
            text: "Look up and smile warmly back at her.",
            reply: "She taps her pen playfully. 'Guess neither of us is getting work done now.'",
          },
          {
            quality: "bad",
            text: "Reply: 'Actually that's a syntax error, not runtime.'",
            reply: "She sighs and goes straight back to her laptop.",
          },
        ],
      },
      {
        prompt: "After a hackathon info session, Kavya walks beside you swinging her laptop bag.",
        choices: [
          {
            quality: "great",
            text: "I'm still nervous I won't know half the stack, so I'd love to team up with someone I can ask dumb questions to.",
            reply: "There are zero dumb questions with me — and honestly, being honest like that is way hotter than faking it.",
          },
          {
            quality: "okay",
            text: "We should totally team up for it this weekend.",
            reply: "I was hoping you'd say that! Let's brainstorm ideas over snacks.",
          },
          {
            quality: "bad",
            text: "I can solo-carry the entire backend, frontend, and AI model easily.",
            reply: "Cool, sounds like you don't need a teammate then.",
          },
        ],
      },
    ],
  },

  sana: {
    cold: [
      {
        prompt: "Sana is organizing welcome-week flyers at a crowded table, smiling politely at passersby.",
        choices: [
          {
            quality: "great",
            text: "Hey! I'm a little nervous walking up to strangers, so I figured I'd just say hi first. Do you need a hand sorting those?",
            reply: "Oh, that was actually really sweet and brave! Yes please — blue flyers on the left.",
          },
          {
            quality: "okay",
            text: "Hey, looks like a busy event table today.",
            reply: "Super busy! Grab a flyer if you're free Friday.",
          },
          {
            quality: "bad",
            text: "Did you hear why the club treasurer quit? Everyone says it was huge drama.",
            reply: "I don't really do campus gossip, sorry.",
          },
        ],
      },
      {
        prompt: "In the crowded hallway between lectures, Sana glances over as someone nearby drops their notes.",
        choices: [
          {
            quality: "great",
            text: "Hold on, let me help grab those pages — the hallway gets chaotic fast!",
            reply: "You beat me to it! That was really kind of you, honestly.",
          },
          {
            quality: "okay",
            text: "Rough transition hour, huh?",
            reply: "Always. Feels like rush hour in a metro station.",
          },
          {
            quality: "bad",
            text: "Haha, did you see that? Classic freshman move — so embarrassing.",
            reply: "Not really funny. Everyone's been there.",
          },
        ],
      },
      {
        prompt: "Sana takes a short breather outside the auditorium, scrolling through event messages.",
        choices: [
          {
            quality: "great",
            text: "You've been running around helping everyone all morning. Remembered to get yourself a break yet?",
            reply: "Wait — no, I totally forgot lunch! Okay, you're surprisingly thoughtful. Thank you for asking.",
          },
          {
            quality: "okay",
            text: "Event planning going smoothly?",
            reply: "Mostly! Just juggling ten group chats at once.",
          },
          {
            quality: "bad",
            text: "Tell me who's secretly dating in the fest committee — I know you hear everything.",
            reply: "Even if I did, I wouldn't share it. Gotta head back inside.",
          },
        ],
      },
    ],
    friendly: [
      {
        prompt: "Sana lights up when she spots you entering the café and waves you over to her table.",
        choices: [
          {
            quality: "great",
            text: "I almost walked past because I overthought saying hi — glad I didn't! How's your day actually going?",
            reply: "I'm SO glad you came over! Honestly, my day just got better. Tell me what you almost overthought!",
          },
          {
            quality: "okay",
            text: "Hey Sana! Mind if I grab the seat across?",
            reply: "Never! How have your classes been treating you this week?",
          },
          {
            quality: "bad",
            text: "Have you heard the rumors about the fest lead? People in my hostel won't stop talking.",
            reply: "Ugh, people always talk. Can we change the subject?",
          },
        ],
      },
      {
        prompt: "During a campus mixer, Sana asks if you're enjoying meeting new people.",
        choices: [
          {
            quality: "great",
            text: "I'm still warming up to big rooms, but you make it look effortless how you make everyone feel included.",
            reply: "Aww, that means a lot! I just try to notice the quiet folks and smile first. Who's someone fun you met today?",
          },
          {
            quality: "okay",
            text: "It's pretty lively! Good music too.",
            reply: "Right? I picked half the playlist! Have you grabbed snacks yet?",
          },
          {
            quality: "bad",
            text: "Mostly just here to judge outfits and hear who got dumped this week.",
            reply: "Yikes... that's really not the vibe I want at my event.",
          },
        ],
      },
      {
        prompt: "After a volunteer drive, Sana smiles as she stacks the last box of donated notebooks.",
        choices: [
          {
            quality: "great",
            text: "That turned out awesome — and honestly, your kindness is the reason half the campus even showed up.",
            reply: "Stop, I'm blushing! No, it takes a whole team — I'm really glad you were part of it. Same time next month?",
          },
          {
            quality: "okay",
            text: "Feels good to get all those boxes packed up!",
            reply: "Totally! My arms are sore, though. Coffee after?",
          },
          {
            quality: "bad",
            text: "I noticed half the volunteers were just there for Instagram photos, kind of pathetic.",
            reply: "They still showed up and helped, so I don't think it's worth tearing them down.",
          },
        ],
      },
    ],
    crush: [
      {
        prompt: "Sana skips over after her last class, skipping her usual group of friends to walk with you instead.",
        choices: [
          {
            quality: "great",
            text: "I love that you always have energy for everyone — and I really appreciate that right now you saved some for me.",
            reply: "Okay, my heart just melted a little! Honestly, you're the person I actually look forward to seeing most.",
          },
          {
            quality: "okay",
            text: "Always brightens my day running into you, Sana.",
            reply: "Right back at you! Wanna grab cold brew on the way out?",
          },
          {
            quality: "bad",
            text: "Quick, spill some tea on why your friends look mad today!",
            reply: "Please don't ask me to talk behind my friends' backs. I thought you knew me better.",
          },
        ],
      },
      {
        prompt: "At the campus fair, Sana hands you a warm paper bag of roasted peanuts and grins brightly.",
        choices: [
          {
            quality: "great",
            text: "Confession: I walked past three times building up the courage to find you. Worth every step.",
            reply: "That's honestly the bravest, sweetest thing! Next time just text me — I'll meet you halfway.",
          },
          {
            quality: "okay",
            text: "You remembered my favorite fair snack! Thank you.",
            reply: "Of course I remembered! Walk with me to the fairy lights?",
          },
          {
            quality: "bad",
            text: "Let's stand over there so we can laugh at the awkward couples taking selfies.",
            reply: "Let them be happy. I'd rather just enjoy the night.",
          },
        ],
      },
      {
        prompt: "She pauses under the glowing archway near the campus gate, smiling softly.",
        choices: [
          {
            quality: "great",
            text: "You're genuinely one of the kindest people on this campus. I'm really glad I said hi first.",
            reply: "Me too — like, really, really glad. You've got such a warm heart once you let yourself show it.",
          },
          {
            quality: "okay",
            text: "Today was honestly one of my favorite days this semester.",
            reply: "Mine too! Let's definitely hang out again soon.",
          },
          {
            quality: "bad",
            text: "I heard two people arguing about you earlier, want me to tell you who?",
            reply: "No thanks. I'd rather end a nice evening on a good note.",
          },
        ],
      },
    ],
  },
};

