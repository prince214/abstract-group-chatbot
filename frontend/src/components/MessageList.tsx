import { useEffect, useRef } from "react";
import type { ChatMessage } from "../state/chatMachine";
import { MessageBubble, TypingBubble } from "./MessageBubble";

export function MessageList({
  messages,
  isSending,
}: {
  messages: ChatMessage[];
  isSending: boolean;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, isSending]);

  return (
    <div className="rcw-messages">
      {messages.map((message) => (
        <MessageBubble key={message.id} message={message} />
      ))}
      {isSending && <TypingBubble />}
      <div ref={endRef} />
    </div>
  );
}
