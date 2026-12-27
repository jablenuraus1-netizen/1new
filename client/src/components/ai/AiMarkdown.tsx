import React from 'react';

export const AiMarkdown: React.FC<{ content: string }> = ({ content }) => {
  return (
    <div className="whitespace-pre-wrap break-words leading-relaxed space-y-1.5">
      {content}
    </div>
  );
};
