import type { ActivitySlide } from '../../lib/slideStudioActivities';
import styles from './Studio.module.css';

export default function NativeSlidePreview({
  slides,
  index,
  setIndex,
}: {
  slides: ActivitySlide[];
  index: number;
  setIndex: (index: number) => void;
}) {
  const current = slides[index];
  if (!current) return null;
  return (
    <section aria-label="Activity preview">
      <small>
        Slide {index + 1} of {slides.length}
      </small>
      <h3>{current.label}</h3>
      <p>{current.text}</p>
      {current.cells && (
        <table>
          <thead>
            <tr>
              {current.cells[0].map((c, i) => (
                <th scope="col" key={i}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {current.cells.slice(1).map((row, i) => (
              <tr key={i}>
                {row.map((c, k) => (
                  <td key={k}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className={styles.actions}>
        {current.links?.map((link, i) =>
          typeof link.target === 'number' ? (
            <button type="button" key={i} onClick={() => setIndex(Number(link.target))}>
              {link.label}
            </button>
          ) : (
            <a href={link.target} target="_blank" rel="noreferrer" key={i}>
              {link.label}
            </a>
          )
        )}
      </div>
      <div className={styles.actions}>
        <button type="button" disabled={!index} onClick={() => setIndex(index - 1)}>
          Previous slide
        </button>
        <button
          type="button"
          disabled={index === slides.length - 1}
          onClick={() => setIndex(index + 1)}
        >
          Next slide
        </button>
      </div>
    </section>
  );
}
