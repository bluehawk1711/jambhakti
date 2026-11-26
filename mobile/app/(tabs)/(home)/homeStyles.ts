import { StyleSheet } from 'react-native';

import { RADIUS } from '@/theme/globals';

export const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  bannerSection: {
    marginTop: 4,
  },
  bannerCard: {
    width: '96%',
    height: 220,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.35)',
    padding: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
  },
  adBanner: {
    marginHorizontal: 16,
    marginTop: 20,
  },
  listFooter: {
    paddingVertical: 16,
  },
  errorState: {
    marginTop: 8,
    marginHorizontal: 20,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  playlistSlide: {
    width: 150,
  },
  artistSlide: {
    width: 90,
  },
  bannerBody: {
    gap: 4,
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  bannerMeta: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
  },
  bannerPlay: {
    marginTop: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  bannerPlayText: {
    fontSize: 13,
    fontWeight: '600',
  },
  emptySection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyText: {
    fontSize: 14,
  },
  listSkeleton: {
    paddingHorizontal: 16,
  },
});
