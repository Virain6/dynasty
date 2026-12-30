// Runtime paths from approved Summit 03, M5-C and C2. Preserve view boxes and even-odd cutouts.
export function Wordmark() {
  return (
    <svg
      className="wordmark"
      role="img"
      aria-label="Dynasty"
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 630 100"
      fill="currentColor"
      fillRule="evenodd"
    >
      <path d="M0 0H56L76 20V80L56 100H0Z M19 17V83H47L57 73V27L47 17Z" />
      <path
        transform="translate(89 0)"
        d="M0 0H21L40 39L59 0H80L50 60V100H30V60Z"
      />
      <path
        transform="translate(182 0)"
        d="M0 0H18L56 63V0H75V100H57L19 37V100H0Z"
      />
      <path
        transform="translate(272 0)"
        d="M0 100L29 0H55L84 100H63L58 80H26L21 100Z M31 63H53L42 21Z"
      />
      <path
        transform="translate(370 0)"
        d="M0 15L15 0H56L71 15V30H52V21L48 17H23L19 21V36L71 52V85L56 100H15L0 85V70H19V79L23 83H48L52 79V64L0 48Z"
      />
      <path transform="translate(457 0)" d="M0 0H74V18H47V100H27V18H0Z" />
      <path
        transform="translate(550 0)"
        d="M0 0H21L40 39L59 0H80L50 60V100H30V60Z"
      />
    </svg>
  );
}
export function Monogram() {
  return (
    <svg
      className="monogram"
      aria-hidden
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 96 100"
      fill="currentColor"
      fillRule="evenodd"
    >
      <path d="M0 0H68L96 28V72L68 100H0Z M8 8V17H61L79 35V65L61 83H8V92H65L88 69V31L65 8Z M8 25V46H36V54H8V75H58L71 62V38L58 25Z" />
    </svg>
  );
}
export function Emblem() {
  return (
    <svg
      className="emblem"
      aria-hidden
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 80"
      fill="currentColor"
      fillRule="evenodd"
    >
      <path d="M50 0L67 29L50 80L33 29Z M0 22L27 35L40 76H17Z M100 22L73 35L60 76H83Z" />
    </svg>
  );
}
