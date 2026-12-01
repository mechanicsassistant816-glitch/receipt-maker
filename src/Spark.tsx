import wordmark from "./assets/walmart-wordmark.png";

export function WalmartMark({ includeSlogan = false }: { includeSlogan?: boolean }) {
  return (
    <div className="wm-mark">
      <img
        className="wm-lockup"
        src={wordmark}
        alt=""
        draggable={false}
      />
      {includeSlogan ? (
        <p className="wm-slogan">Save money. Live better.</p>
      ) : null}
    </div>
  );
}
