
# 🎄 Christmas Magic

### An Interactive 3D Christmas Experience with Hand Tracking

**A Christmas tree you can interact with using your hands. And a canvas you can draw on without touching your screen.**

Christmas Magic started as an experiment with hand tracking and 3D graphics. I wanted to see how natural it could feel to interact with something on a screen without using a mouse or keyboard.

The result is a small interactive Christmas experience where you can explore a 3D Christmas tree, control its movement with your hands, and switch to a drawing canvas to create your own artwork.

This project builds on an existing open-source Christmas tree project. I've worked on improving the original interactions, making hand movement more responsive, hosting the tracking models locally, and adding a completely separate drawing experience.

It's still a work in progress, and there's plenty of room to make it better.

---

## ✨ Take a Look

<p align="center">
  <img src="public/pic7.png" width="100%" alt="Christmas Magic — Main Showcase" />
</p>

<p align="center">
  <img src="public/pic4.png" width="100%" alt="Christmas Magic — Hand Controlled Interaction" />
</p>

<p align="center">
  <img src="public/demo.gif" width="100%" alt="Christmas Magic Animated Demo" />
</p>

*Move your hands and see what happens.*

🎬 [Watch the Full Demo](public/Demo-final.mp4)

---

## 🎁 What Can You Do?

- **Explore a 3D Christmas Tree:** Interact with a festive 3D scene using your hands.
- **Control Movement:** Move your hands left and right to interact with the scene.
- **Use Hand Tracking:** Control the experience through your webcam without a dedicated controller.
- **Enjoy Smoother Interaction:** Improved movement speed and responsiveness compared to the original project.
- **Run Models Locally:** Hand-tracking model assets are included locally instead of relying on remote model loading.
- **Draw with Your Hands:** Switch to Living Canvas and use your hand movements to create drawings.
- **Try Two Different Experiences:** Explore the Christmas tree or spend some time creating something on the canvas.

---

## 🖐️ Two Experiences, One Project

### 🎄 Christmas Tree

The main experience is an interactive 3D Christmas tree. Your webcam tracks your hand movements, allowing you to interact with the scene in a more natural way.

### 🎨 Living Canvas

This is an additional feature I wanted to explore beyond the original Christmas tree.

Living Canvas turns your hand into a drawing tool. You can move your hand in front of the camera and create artwork without physically touching the screen.

There's plenty of potential to expand this part with more colors, brushes, and creative tools.

---

## 🖼️ Screenshots

### Christmas Experience

<p align="center">
  <img src="public/pic1.png" width="100%" alt="Christmas Magic — Christmas Experience" />
</p>

### Interactive Environment

<p align="center">
  <img src="public/pic2.png" width="100%" alt="Christmas Magic — Interactive Environment" />
</p>

### 3D Christmas Scene

<p align="center">
  <img src="public/pic3.png" width="100%" alt="Christmas Magic — 3D Scene" />
</p>

### Hand Interaction

<p align="center">
  <img src="public/pic4.png" width="100%" alt="Christmas Magic — Hand Interaction" />
</p>

### Creative Experience

<p align="center">
  <img src="public/pic5.png" width="100%" alt="Christmas Magic — Creative Experience" />
</p>

### 3D Interaction

<p align="center">
  <img src="public/pic6.png" width="100%" alt="Christmas Magic — Interactive 3D Environment" />
</p>

### Additional Preview

<p align="center">
  <img src="public/pic7.png" width="100%" alt="Christmas Magic — Additional Preview" />
</p>

---

## 🛠️ Built With

| Technology | Purpose |
|:---|:---|
| React | User interface |
| TypeScript | Application development |
| Vite | Development and build tooling |
| Three.js | 3D graphics |
| React Three Fiber | 3D rendering with React |
| Hand Tracking | Hand detection and interaction |
| Webcam API | Camera access |

---

## 🚀 Run It Locally

Want to try it yourself or experiment with the code? Here's how to get started.

### Requirements

- Node.js
- npm
- A webcam
- A modern browser with camera access support

### Installation

Clone the repository:

```bash
git clone https://github.com/VIDAKHOSHPEY22/Christmas-Magic.git
```

Move into the project directory:

```bash
cd Christmas-Magic
```

Install the dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL provided by Vite and allow camera access when prompted.

**A small tip:** Good lighting and keeping your hand visible in the camera frame can make tracking more reliable.

---

## 📁 Project Structure

```text
Christmas-Magic/
├── public/
│   ├── models/              # Local hand-tracking models
│   ├── photos/              # Visual assets
│   ├── demo.gif             # Animated preview
│   ├── Demo-final.mp4       # Full demo video
│   ├── pic1.png
│   ├── pic2.png
│   ├── pic3.png
│   ├── pic4.png
│   ├── pic5.png
│   ├── pic6.png
│   └── pic7.png
├── src/
├── package.json
├── vite.config.ts
└── README.md
```

---

## ⚠️ A Few Things to Keep in Mind

Hand tracking can behave differently depending on your camera and environment.

- **Lighting matters:** Very dark environments can make hand detection less reliable.
- **Keep your hand visible:** Try to stay within the camera frame.
- **Avoid covering your fingers:** Overlapping fingers or objects can affect detection.
- **Camera quality makes a difference:** Older or low-resolution webcams may produce less reliable results.
- **Performance depends on your device:** Real-time tracking and 3D rendering can be demanding on older hardware.
- **Allow camera access:** Your browser needs permission to use the webcam.

These are also some of the areas where future improvements would be valuable.

---

## 💡 What Could Be Better?

There are plenty of things I'd like to explore next. Some are small improvements, while others could turn into entirely new features.

- [ ] More reliable hand tracking in different lighting conditions.
- [ ] Customizable gestures and interaction settings.
- [ ] More colors, brushes, and drawing tools.
- [ ] Undo, redo, and clear-canvas options.
- [ ] More interactive Christmas decorations.
- [ ] New 3D objects and animations.
- [ ] Better performance on lower-end devices.
- [ ] Improved mobile support.
- [ ] The ability to save and export drawings.
- [ ] More experiences that go beyond the Christmas tree.

**Have an idea I haven't thought of? I'd genuinely love to see it.**

---

## 🤝 Want to Make It Better?

This project is open to experimentation, and I'd be happy to see other developers take it in new directions.

You don't need to make a huge contribution. Fixing a small bug, improving hand detection, adding a drawing feature, or making the experience run better on older devices can all make a difference.

If you'd like to contribute:

1. Fork the repository.
2. Create a new branch for your changes.
3. Make your improvements.
4. Test them locally.
5. Open a pull request and explain what you've changed.

Found a bug? Have a feature request? Feel free to open an issue and share your thoughts.

I'm especially interested in ideas involving computer vision, gesture recognition, Three.js, and creative browser experiences.

---

## 🌱 Original Project & Credits

This project is based on the original work by [@moleculemmeng020425](https://github.com/moleculemmeng020425).

The original implementation gave me a starting point, and I built on it with several changes:

- Improved left and right hand movement.
- More responsive movement and interaction speed.
- Local hosting of the hand-tracking models.
- A separate hand-controlled drawing canvas.
- Additional refinements to the interaction experience.

You can find the original project here:

[**moleculemmeng020425/christmas-tree**](https://github.com/moleculemmeng020425/christmas-tree)

Credit goes to the original creator for the initial implementation. This repository is an adaptation with additional features and modifications.

---

## 📜 License

This project is distributed under the **MIT License**.

It builds upon the original project, which is also licensed under MIT. The original copyright and license notices should be preserved when redistributing the project.

See the [LICENSE](LICENSE) file for details.

---

## ⭐ If You Like It

If you find this project interesting, consider giving it a star on GitHub.

And if you have an idea that could make it more fun, useful, or technically interesting, don't keep it to yourself. Contributions and suggestions are always welcome.

[🎄 **Explore Christmas Magic on GitHub**](https://github.com/VIDAKHOSHPEY22/Christmas-Magic)

*Built with curiosity and a little Christmas spirit.*
