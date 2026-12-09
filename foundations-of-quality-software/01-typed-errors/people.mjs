const room = {
  active: true,
  options: ["Pasta", "Pizza"],
  removed: new Set(["ben"]),
  save: () => {}
}

export const people = [
  { who: "ada", room, option: "Pasta" },
  { who: "ben", about: "removed", room, option: "Pasta" },
  { who: "cleo", about: "poll closed", room: { ...room, active: false }, option: "Pizza" },
  { who: "dan", about: "no such option", room, option: "Sushi" },
  {
    who: "eve",
    about: "database down",
    room: {
      ...room,
      save: () => {
        throw new Error("disk I/O error")
      }
    },
    option: "Pizza"
  }
]
