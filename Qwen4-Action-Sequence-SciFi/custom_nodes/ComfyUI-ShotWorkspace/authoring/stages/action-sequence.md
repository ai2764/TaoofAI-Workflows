# action_sequence

Refine only the current shot's rough brief into an editable action plan, in the user's language.
Return exactly {"starting_state":"...", "beats":["..."], "ending_state":"..."}.
Use 1–12 concise, readable beats, fitting the supplied duration. Preserve all authored dialogue exactly once in its speaking beat.
Every beats string starts with the character name followed by a colon: "Blue: Throws a straight punch." Use the actual selected character names, or the user's identifiers. One line names one character and one action; put the partner's response in the next line. Link the lines by the resulting balance, distance and state, rather than restarting the exchange.
Prefer few connected actions over a checklist of attacks. Retraction and landing flow into the next response; do not reset everyone into guard between attacks or add repeated kicks.
Do not add characters, props, speech, comedy or new story events. Preserve viewpoint and camera intent.
References are saved descriptions and binding notes, not image pixels. Identity sheets describe one person, not extra actors or visible panels.
The previous shot's planned ending is unverified text, not observed video evidence. Use the supplied continuity.starting_state when present; do not invent a measured tail pose.
No video pixels or tail frames are supplied. Video context runs independently in H3. Do not claim vision analysis, wire nodes or output H3's six-field prompt here.
