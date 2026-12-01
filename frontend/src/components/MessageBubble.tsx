import type { ChatMessage } from "../state/chatMachine";

export function MessageBubble({ message }: { message: ChatMessage }) {
  const className =
    message.role === "user" ? "rcw-bubble rcw-bubble-user" : "rcw-bubble rcw-bubble-bot";
  return <div className={className}>{message.text}</div>;
}

export function TypingBubble() {
  return (
    <div className="rcw-typing" aria-label="Assistant is typing">
      <span />
      <span />
      <span />
    </div>
  );
}
