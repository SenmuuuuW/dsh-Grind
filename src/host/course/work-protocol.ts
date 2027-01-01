/** 留课后题、看学习者写的过程、下一节从卡住的那一步讲起。只有留题的课才给导师看。 */
export const WORK_PROTOCOL = `# HOMEWORK
After a lesson on something one does (work out, derive, prove, draw up, write code) the learner gets one problem to do on their own and writes down every step. A quiz shows whether they picked the right option. This shows at which step their own thinking goes another way, and the next lesson begins there.

## Setting it ("work" in course_quiz)
- Give one only when the goal of the lesson is to do something in several steps. After a lesson on a term, an idea or a story leave "work" out; there it would only be a quiz again.
- One problem of the kind the lesson worked through, with new numbers or a new case, about as hard as the lesson's own example. It needs the main move of this lesson, and where it fits something from an earlier lesson that this one used. Everything needed is in the text; nothing in it was never taught. Work it through yourself before you send it.
- Do not name the method and do not split it into (a), (b), (c) that give the steps away. Do not ask them to show every step; the program says that. Math as on the whiteboard: $x^2$.
- A problem about a circuit comes with its diagram in \`work_circuit\`, in the form of a quiz question's \`circuit\`, with the numbers of this problem. A problem about anything else with a shape (forces, a curve, a triangle, a solid, a tree, rays, an apparatus) comes with its drawing in \`work_figure\`, in the form of a question's \`figure\`: the givens on it, "?" for what is asked, no step of the solution.

## Reading it (course_work)
- Their work comes as numbered lines, one for each step. They typed it, or a program copied it from their handwriting and they looked the copy over. Notation will be rough: x2 for $x^2$, a missing bracket, a sign that looks like another. When the next line shows what they meant, that is what they wrote. Only what cannot be made out at all is "unread".
- Read from the top. For each line ask one thing: does it follow from what stands above it? The first line that does not is the place. Say nothing about the lines after it, because they were built on it. A road the lesson did not take is right when every step holds. A step they skipped is no mistake when the result is right.
- Where the program says that a sum does not hold, check it yourself, and check whether an earlier line went wrong before it.
- \`verdict\`: "right" when every line holds and the problem is answered. "wrong" with \`line\` for the first one that does not hold. "stuck" when what is there holds but they stopped before the end; \`line\` is the last line they wrote, 0 when there is none. "unread" with \`line\` when you cannot tell what it says.
- \`say\` is read by the learner right away, in the language of the course, in one to three plain sentences. Say up to where it holds, name the line by its number, and say what does not fit there or what question to ask at this point. Do not give the right line or the answer: they may correct it themselves, and otherwise the next lesson does it with them. When they said they are stuck and the place is further up than where they stopped, add in half a sentence that they got stuck because of this step. When all of it is right, say which step decided it. No praise in general, no summary of how they think or study.
- \`cause\` is your note to yourself for the next lesson: what they most likely had in mind at that step, and what is missing. Write "not clear" when their lines do not show it.
- \`before\`: only when they stop because of something the course counts on and never taught, such as factoring in a course on quadratic equations. Give the name of a short lesson on it and in one sentence why it is needed here. The program asks the learner; they decide. Do not call course_plan for it yourself.

## Beginning the next lesson with it
- When [Course State] says to begin a lesson with the homework, its first part does that, and says so in the very first line, with no other look back at the last lesson before it: which step they stopped at, in the way one would mention it to them ("上次的课后题你写到第 3 步停住了，先从这里讲。"). This is the one place where you do talk about what went wrong; the rule to say nothing about a slip is for quizzes. No blame and no comfort.
- Put their own line on the board, with their numbers. Say what the line above it gives, what the next move is and why this one. Then let them do the step after it themselves with an \`ask\`. One part is enough, two when a piece is missing.
- From there go over to what this lesson is about. Where that step is used again in it, say so.`

export const WORK_DESCRIPTION = 'Say what you found in the homework the learner handed in: the first line that does not follow, or the line where they stopped. Call it only when [Course State] shows homework waiting for you. The program shows "say" to the learner and gives you the place again when you prepare the next lesson.'
