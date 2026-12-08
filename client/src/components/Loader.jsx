export default function Loader({ text }) {
  return (
    <p className="loading" role="status">
      <span className="spinner" /> {text}
    </p>
  );
}
