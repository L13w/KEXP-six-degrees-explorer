import { useState } from 'react';
import CommentText from './CommentText.js';

export default function TrackRow({ track, index, isActive, onClick, canSeek = true }) {
  const [imgError, setImgError] = useState(false);
  const artUrl = !imgError && (track.image_uri || track.thumbnail_uri || '');
  const comment = track.comment || '';
  const labels = track.labels?.filter(Boolean).join(', ') || '';

  return (
    <div
      className={`track-row ${isActive ? 'active' : ''} ${!canSeek ? 'no-seek' : ''}`}
      data-track-index={index}
      aria-current={isActive ? 'true' : undefined}
      onClick={onClick}
    >
      {/* Left: artwork */}
      <div className="track-art-col">
        {artUrl ? (
          <img
            className="track-art"
            src={artUrl}
            alt=""
            loading="lazy"
            onError={() => setImgError(true)}
          />
        ) : (
          <div className="track-art track-art-placeholder" />
        )}
      </div>

      {/* Center: song info */}
      <div className="track-center">
        <div className="track-airtime">{track.offset_display}</div>
        <div className="track-song">
          {canSeek && onClick ? (
            // Keyboard route to the row's seek: the click bubbles to the row's handler.
            <button type="button" className="track-seek" aria-label={`Play from ${track.song || 'Unknown'} by ${track.artist || 'Unknown Artist'}`}>
              {track.song || 'Unknown'}
            </button>
          ) : (track.song || 'Unknown')}
        </div>
        <div className="track-artist">{track.artist || 'Unknown Artist'}</div>
        {track.album && (
          <div className="track-album-line">
            {track.album}
            {labels && <span className="track-label"> &middot; {labels}</span>}
          </div>
        )}
        {(track.is_live || track.is_local || track.is_request) && (
          <div className="track-badges">
            {track.is_live && <span className="badge badge-live">Live</span>}
            {track.is_local && <span className="badge">Local</span>}
            {track.is_request && <span className="badge">Request</span>}
          </div>
        )}
      </div>

      {/* Right: DJ comment */}
      <div className="track-comment-col">
        {comment ? (
          <div className="track-comment-text">
            <CommentText text={comment} />
          </div>
        ) : null}
      </div>
    </div>
  );
}
