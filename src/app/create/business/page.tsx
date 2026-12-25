import Editor from '../Editor';
import '../editor.css';
export const metadata = {
  title: 'Create a brand video | MPDEE Studio',
  description:
    'Turn your own photos, wording and colours into a short editable video and four posts.',
};
export default function BusinessPage() {
  return <Editor business />;
}
