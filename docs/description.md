# Project description

Samuel's own text, collected here. The first part is from the ITP projects database entry ("Study Ball: A Revolutionary Interactive Learning Tool", Winter Show 2024; classes: ICM, Intro to Phys. Comp.). The second is from the portfolio page.

## ITP projects database (December 2024)

**About.** Study Ball is an interactive learning device that features trivia questions across various subjects, designed to improve memory retention, making studying a fun, engaging, and effective experience.

**Description.** The Study Ball is a groundbreaking device designed to transform the way you learn, offering a tactile and interactive study experience that makes learning fun and effective. Unlike traditional study methods, Study Ball combines the thrill of trivia with the power of repetition, creating an engaging way to reinforce key concepts and boost retention. At its core, Study Ball is equipped with hundreds of questions across various subjects, ranging from art and science to vocabulary and math. This diverse range of topics ensures that learners of all ages and academic levels can benefit from its use. The device is designed to make learning an active, hands-on process. Simply select a subject, and Study Ball will prompt you with a series of questions to test your knowledge. What sets Study Ball apart is its focus on repetition. By engaging with the device repeatedly, you strengthen your memory and comprehension, which leads to deeper understanding and longer-lasting retention. The device's simple interface allows users to focus on learning without distractions, while its engaging format makes studying less intimidating and more enjoyable. Whether you're preparing for exams, mastering new skills, or just looking to expand your knowledge, Study Ball turns studying into an interactive, rewarding experience. Perfect for solo study sessions or group learning, it supports a personalized approach to education and enhances overall learning effectiveness.

**Technical description.** Technically, this project integrates a rotary encoder for user input, an Arduino to process the data, and p5.js to display and interact with the trivia content. The rotary encoder allows users to scroll through questions and topics as well as input answers, while the Arduino manages the system's functions, and p5.js creates a simple interface to show questions, feedback, and progress.

**User scenario.** People will engage with the Study Ball by physically interacting with the ball itself, rotating it to select topics and navigate through trivia questions. The ball's design makes it intuitive and fun to use: users simply rotate the ball to trigger the questions, and the device provides instant feedback based on their answers. This hands-on approach encourages active participation, whether for solo learning or group study sessions. The tactile interaction with the ball makes the learning process feel like a game, keeping users engaged while reinforcing key concepts.

## Portfolio page

**Overview.** Study Ball is a tactile learning device that uses a trivia model with hundreds of questions across subjects. The physical ball form factor emphasizes learning through repetition, designed to boost retention, memory, and comprehension via an accessible and engaging interface.

**Problem.** Studying often relies on passive review: flashcards, re-reading, or digital apps that demand screen time. Study Ball introduces a physical, interactive form factor that makes repetition feel active and keeps hands engaged without adding another screen to the equation.

## Notes on the code

- The questions in the final version are math (arithmetic to calculus) and vocabulary: 699 in all. "Art and science" were planned but are not in the question sets.
- The quiz runs on a computer screen next to the ball. The ball itself has no display.
