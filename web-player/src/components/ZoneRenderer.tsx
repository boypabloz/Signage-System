import { LayoutZone, QueueSlot } from '../types';
import QueueBox from './QueueBox';
import VideoPlayer from './VideoPlayer';
import SlideShow from './SlideShow';
import RunningText from './RunningText';
import DateTime from './DateTime';
import ScheduleTable from './ScheduleTable';

interface Props {
  zone: LayoutZone;
  apiUrl: string;
  queueSlots?: QueueSlot[];
  highlightedSlot?: number | null;
}

function ZoneRenderer({ zone, apiUrl, queueSlots = [], highlightedSlot }: Props) {
  // Convert percentage to pixels (1920x1080 base)
  const position = {
    x: (zone.x / 100) * 1920,
    y: (zone.y / 100) * 1080,
    w: (zone.width / 100) * 1920,
    h: (zone.height / 100) * 1080,
  };

  const style: React.CSSProperties = {
    position: 'absolute',
    left: position.x,
    top: position.y,
    width: position.w,
    height: position.h,
    zIndex: zone.zIndex,
    overflow: 'hidden',
  };

  // Apply border radius based on shape
  if (zone.shape === 'circle') {
    style.borderRadius = '50%';
  } else if (zone.shape === 'rounded') {
    style.borderRadius = `${zone.borderRadius}px`;
  }

  // Widget Rendering
  if (zone.widgetType) {
    switch (zone.widgetType) {
      case 'queue':
      case 'queue_widget': { 
        // queue_widget with multiple slots vs single queue
        if (zone.widgetType === 'queue_widget' && zone.widgetConfig?.slots) {
          // Render multiple queue boxes in grid
          const slots = zone.widgetConfig.slots || 5;
          const queueBoxes = [];
          
          for (let i = 1; i <= slots; i++) {
            const slot = queueSlots.find((s) => s.slotNumber === i);
            const boxHeight = position.h / slots;
            // For nested boxes, use RELATIVE positioning (0,0 is parent container's top-left)
            const boxPosition = {
              x: 0,  // Relative to parent container, not viewport
              y: (boxHeight * (i - 1)),  // Stack vertically within parent
              w: position.w,
              h: boxHeight,
            };
            
            queueBoxes.push(
              <QueueBox
                key={i}
                slotNumber={i}
                loketName={slot?.loketName || `Loket ${i}`}
                currentNumber={slot?.currentNumber || '-'}
                position={boxPosition}
                isHighlighted={highlightedSlot === i}
              />
            );
          }
          
          return (
            <div key={zone.id} style={style}>
              {queueBoxes}
            </div>
          );
        }
        
        // Single queue box - use absolute positioning directly
        const slotNumber = zone.widgetConfig?.slotNumber || 1;
        const slot = queueSlots.find((s) => s.slotNumber === slotNumber);
        
        return (
          <QueueBox
            key={zone.id}
            slotNumber={slotNumber}
            loketName={slot?.loketName || `Loket ${slotNumber}`}
            currentNumber={slot?.currentNumber || '-'}
            position={position}
            isHighlighted={highlightedSlot === slotNumber}
          />
        );
      }

      case 'running_text': {
        const text = zone.widgetConfig?.text || 'Selamat Datang';
        return (
          <RunningText key={zone.id} text={text} position={position} style={style} />
        );
      }

      case 'datetime': {
        return (
          <DateTime key={zone.id} position={position} style={style} />
        );
      }

      case 'schedule': {
        const scheduleData = zone.widgetConfig?.scheduleData || [];
        return (
          <ScheduleTable key={zone.id} scheduleData={scheduleData} position={position} style={style} />
        );
      }

      default:
        return (
          <div key={zone.id} style={style}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: 'rgba(255,255,255,0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '14px',
              }}
            >
              Unknown Widget: {zone.widgetType}
            </div>
          </div>
        );
    }
  }

  // Playlist Rendering
  if (zone.playlist && zone.playlist.items.length > 0) {
    const mediaItems = zone.playlist.items
      .sort((a, b) => a.order - b.order)
      .map((item) => ({
        url: `${apiUrl}${item.media.url}`,
        type: item.media.type,
        duration: item.duration,
      }));

    // Check if all media are images (slideshow) or videos
    const allImages = mediaItems.every((m) => m.type.startsWith('image/'));
    const hasVideos = mediaItems.some((m) => m.type.startsWith('video/'));

    if (allImages) {
      // Render as slideshow
      return (
        <SlideShow
          key={zone.id}
          slides={mediaItems.map((m) => m.url)}
          position={position}
          duration={mediaItems[0]?.duration * 1000 || 5000}
          style={style}
        />
      );
    } else if (hasVideos) {
      // Render as video player
      const videoUrls = mediaItems
        .filter((m) => m.type.startsWith('video/'))
        .map((m) => m.url);

      return (
        <VideoPlayer
          key={zone.id}
          videos={videoUrls}
          position={position}
          style={style}
        />
      );
    } else {
      // Mixed content - treat as slideshow
      return (
        <SlideShow
          key={zone.id}
          slides={mediaItems.map((m) => m.url)}
          position={position}
          duration={5000}
          style={style}
        />
      );
    }
  }

  // Empty zone
  return (
    <div key={zone.id} style={style}>
      <div
        style={{
          width: '100%',
          height: '100%',
          background: 'rgba(100,100,100,0.1)',
          border: '1px dashed rgba(255,255,255,0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'rgba(255,255,255,0.3)',
          fontSize: '14px',
        }}
      >
        {zone.name} (Empty)
      </div>
    </div>
  );
}

export default ZoneRenderer;
