import Editor from './Editor';
import './editor.css';
export const metadata = {
  title: 'Create a video | MPDEE Studio',
  description: 'Make a short social video locally in your browser.',
  robots: { index: false, follow: false },
};
export default function Create() {
  return <Editor />;
}
