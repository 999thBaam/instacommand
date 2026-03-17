import prisma from '../lib/prisma';
import {
  createMediaContainer,
  createCarouselContainer,
  getContainerStatus,
  publishContainer,
} from './instagram-api';
import { MediaType, ScheduledPostStatus } from '../generated/prisma/client';

// ─── Constants ────────────────────────────────────────────────────────────────

const POLL_INTERVAL_MS = 30_000; // 30 seconds
const MAX_POLLS = 10;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ─── Publisher ────────────────────────────────────────────────────────────────

/**
 * Publish a scheduled post to Instagram.
 * Handles image, reel (video), and carousel media types.
 */
export async function publishPost(scheduledPostId: string): Promise<void> {
  // Fetch scheduled post with account details
  const scheduledPost = await prisma.scheduledPost.findUnique({
    where: { id: scheduledPostId },
    include: {
      account: true,
    },
  });

  if (!scheduledPost) {
    console.warn(`[publisher] Scheduled post not found: ${scheduledPostId}`);
    return;
  }

  // Only process pending posts
  if (scheduledPost.status !== ScheduledPostStatus.pending) {
    console.log(`[publisher] Skipping post ${scheduledPostId} — status is ${scheduledPost.status}`);
    return;
  }

  const { account } = scheduledPost;
  const mediaUrls = scheduledPost.mediaUrls as string[];

  try {
    let publishedMediaId: string;

    if (scheduledPost.mediaType === MediaType.carousel) {
      // ── Carousel ─────────────────────────────────────────────────────────
      // Create a child container for each media URL
      const childIds: string[] = [];
      for (const url of mediaUrls) {
        const isVideo = /\.(mp4|mov|avi)$/i.test(url);
        const childId = await createMediaContainer(account.igUserId, account.accessToken, {
          imageUrl: isVideo ? undefined : url,
          videoUrl: isVideo ? url : undefined,
          isCarouselItem: true,
        });
        childIds.push(childId);
      }

      // Create carousel container with caption
      const carouselId = await createCarouselContainer(
        account.igUserId,
        account.accessToken,
        childIds,
        scheduledPost.caption ?? undefined
      );

      // Publish the carousel
      publishedMediaId = await publishContainer(
        account.igUserId,
        carouselId,
        account.accessToken
      );
    } else if (scheduledPost.mediaType === MediaType.reel) {
      // ── Reel (video) ─────────────────────────────────────────────────────
      const videoUrl = mediaUrls[0];
      if (!videoUrl) {
        throw new Error('No video URL provided for reel');
      }

      const containerId = await createMediaContainer(account.igUserId, account.accessToken, {
        videoUrl,
        caption: scheduledPost.caption ?? undefined,
      });

      // Poll for processing status
      let status = '';
      for (let i = 0; i < MAX_POLLS; i++) {
        await sleep(POLL_INTERVAL_MS);
        status = await getContainerStatus(containerId, account.accessToken);
        if (status === 'FINISHED') break;
        if (status === 'ERROR') {
          throw new Error(`Video processing error: container ${containerId} status is ERROR`);
        }
        console.log(`[publisher] Poll ${i + 1}/${MAX_POLLS} — status: ${status}`);
      }

      if (status !== 'FINISHED') {
        throw new Error('Video processing timed out');
      }

      publishedMediaId = await publishContainer(
        account.igUserId,
        containerId,
        account.accessToken
      );
    } else {
      // ── Image ─────────────────────────────────────────────────────────────
      const imageUrl = mediaUrls[0];
      if (!imageUrl) {
        throw new Error('No image URL provided');
      }

      const containerId = await createMediaContainer(account.igUserId, account.accessToken, {
        imageUrl,
        caption: scheduledPost.caption ?? undefined,
      });

      publishedMediaId = await publishContainer(
        account.igUserId,
        containerId,
        account.accessToken
      );
    }

    // ── On success: create Post record and update scheduled post ───────────
    await prisma.post.create({
      data: {
        accountId: scheduledPost.accountId,
        igMediaId: publishedMediaId,
        mediaType: scheduledPost.mediaType,
        caption: scheduledPost.caption ?? null,
        publishedAt: new Date(),
      },
    });

    await prisma.scheduledPost.update({
      where: { id: scheduledPostId },
      data: {
        status: ScheduledPostStatus.published,
        publishedPostId: publishedMediaId,
      },
    });

    console.log(`[publisher] Successfully published post ${scheduledPostId} — ig media id: ${publishedMediaId}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[publisher] Failed to publish post ${scheduledPostId}:`, message);

    await prisma.scheduledPost.update({
      where: { id: scheduledPostId },
      data: {
        status: ScheduledPostStatus.failed,
        errorMessage: message,
      },
    });
  }
}
