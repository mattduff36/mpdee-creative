import Editor from '../Editor';
import '../editor.css';

export const metadata = {
  title: 'Make your first video | MPDEE Studio',
  robots: { index: false, follow: false },
};

export default function FirstVideo() {
  return <Editor starter />;
}
