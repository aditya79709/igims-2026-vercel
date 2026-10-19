const nights = [
  {
    id: "opening-night",
    day: "Day 1",
    date: "18 December 2026",
    night: "Opening Night",
    artist: "Akhil Sachdeva",
    supportingAct: "DJ Night",
    finale: false,
  },
  {
    id: "star-night",
    day: "Day 2",
    date: "19 December 2026",
    night: "Star Night",
    artist: "Asees Kaur",
    supportingAct: "DJ Night",
    finale: false,
  },
  {
    id: "pro-night",
    day: "Day 3",
    date: "20 December 2026",
    night: "Pro Night",
    artist: "Darshan Raval",
    supportingAct: "DJ Night",
    finale: true,
  },
] as const;

export function ProNightLineup() {
  return (
    <div className="edition-night-lineup">
      {nights.map((night, index) => (
        <article
          key={night.day}
          id={night.id}
          className="edition-night-card"
          data-finale={night.finale}
        >
          <header className="edition-night-date">
            <span>{night.day}</span>
            <time dateTime={`2026-12-${18 + index}`}>{night.date}</time>
          </header>
          <h3>{night.night}</h3>
          <p className="edition-night-expected">Expected artist</p>
          <p className="edition-night-artist">{night.artist}</p>
          <p className="edition-night-support">+ {night.supportingAct}</p>
        </article>
      ))}
    </div>
  );
}
