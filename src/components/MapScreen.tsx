import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { VillageTheme } from '@/constants/theme';
import { usePosts } from '@/context/PostContext';
import { useAuth } from '@/context/AuthContext';
import { VillagePost, FilterCategory, PostCategory, MapCoordinates } from '@/types';
import { CHINNALAPATTI_CENTER } from '@/constants/mockData';

// Known places in Chinnalapatti for instant offline search & quick suggestions
const CHINNALAPATTI_PLACES = [
  { name: 'Thevar silai chinnnalapatti', lat: 10.29005205523744, lng: 77.91822761234287, type: 'Junction' },
  { name: 'Chinnalapatti Bus Stand', lat: 10.28789098134633, lng: 77.91906447493712, type: 'Transit' },
  { name: 'Poonjolai', lat: 10.283459786434, lng: 77.91905968584899, type: 'Residential' },
  { name: 'Sri Anjali Varadha Anjaneyar Temple', lat: 10.288597731065387, lng: 77.91306671668495, type: 'Temple' },
  { name: 'Devangar Higher Secondary School', lat: 10.283770947245218, lng: 77.91493724417863, type: 'School' },
  { name: 'Primary Health Centre (PHC)', lat: 10.284634829517934, lng: 77.9216756215117, type: 'Hospital' },
  { name: 'Chinnalapatti Police Station', lat: 10.287304820524328, lng: 77.9149329348881, type: 'Ward' },
  { name: 'Chinnalapatti Town Panchayat Office', lat: 10.286777371597333, lng: 77.91464764715164, type: 'Junction' },
  { name: 'Kasthurba Hospital', lat: 10.279222058903452, lng: 77.92307082225071, type: 'Market' },
  { name: 'Sri Sivasubramaniaswamy Temple', lat: 10.290920223613854, lng: 77.91588696447252, type: 'Ward' },
];

export function MapScreen() {
  const {
    posts,
    setActiveCategory,
    setSelectedTab,
    setIsCreateModalOpen,
    deletePost,
    canUserDeletePost,
    setActiveCommentPost,
    selectedMapPost,
    setSelectedMapPost,
    openCreatePostWithLocation,
  } = usePosts();
  const { currentUser } = useAuth();

  const [mapCategory, setMapCategory] = useState<FilterCategory>('all');
  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [selectedTapLocation, setSelectedTapLocation] = useState<{
    lat: number;
    lng: number;
    title: string;
  } | null>(null);

  const webViewRef = useRef<WebView>(null);
  const iframeRef = useRef<any>(null);

  const filteredPosts = useMemo(() => {
    return posts.filter((p): p is VillagePost & { mapCoords: MapCoordinates } => {
      // Must have valid coordinates
      const hasCoords = !!p.mapCoords && typeof p.mapCoords.latitude === 'number' && typeof p.mapCoords.longitude === 'number';
      if (!hasCoords) return false;
      if (mapCategory === 'all') return true;
      return p.category === mapCategory;
    });
  }, [posts, mapCategory]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return CHINNALAPATTI_PLACES.filter(
      (p) => p.name.toLowerCase().includes(q) || p.type.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const mapFilters: { key: FilterCategory; label: string; icon: any }[] = [
    { key: 'all', label: 'All Pins', icon: 'location' },
    { key: 'issues', label: 'Issues', icon: 'alert-circle' },
    { key: 'festivals', label: 'Festivals', icon: 'sparkles' },
    { key: 'announcement', label: 'Announcements', icon: 'megaphone' },
    { key: 'news', label: 'News', icon: 'newspaper' },
  ];

  const getPinColor = (cat: PostCategory) => {
    switch (cat) {
      case 'issues':
        return VillageTheme.colors.issues.primary;
      case 'festivals':
        return VillageTheme.colors.festivals.primary;
      case 'announcement':
        return VillageTheme.colors.announcement.primary;
      case 'news':
        return VillageTheme.colors.news.primary;
    }
  };

  const getPinIcon = (cat: PostCategory) => {
    switch (cat) {
      case 'issues':
        return 'alert-circle';
      case 'festivals':
        return 'sparkles';
      case 'announcement':
        return 'megaphone';
      case 'news':
        return 'newspaper';
    }
  };

  const handleOpenFeed = (cat: FilterCategory) => {
    setActiveCategory(cat);
    setSelectedTab('home');
  };

  // Send updates to map without reloading WebView/iframe
  const syncMapData = useCallback(() => {
    const serializedPosts = filteredPosts.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      lat: p.mapCoords.latitude,
      lng: p.mapCoords.longitude,
      authorName: p.authorName,
      location: p.location,
    }));

    const payload = {
      type: 'UPDATE_MAP_DATA',
      posts: serializedPosts,
      selectedPostId: selectedMapPost?.id || null,
      mapType,
      selectedTapLocation,
    };

    if (Platform.OS === 'web') {
      if (iframeRef.current && iframeRef.current.contentWindow) {
        iframeRef.current.contentWindow.postMessage(payload, '*');
      }
    } else {
      const jsCode = `if (window.handleDataUpdate) { window.handleDataUpdate(${JSON.stringify(payload)}); } true;`;
      webViewRef.current?.injectJavaScript(jsCode);
    }
  }, [filteredPosts, selectedMapPost, mapType, selectedTapLocation]);

  useEffect(() => {
    syncMapData();
  }, [syncMapData]);

  // Handle incoming messages from the embedded Leaflet / Google Map
  const handleMapMessage = (rawMsg: string) => {
    try {
      const data = typeof rawMsg === 'string' ? JSON.parse(rawMsg) : rawMsg;
      if (data.type === 'PIN_CLICK') {
        const found = posts.find((p) => p.id === data.postId);
        if (found) {
          setSelectedMapPost(found);
          setSelectedTapLocation(null);
        }
      } else if (data.type === 'MAP_CLICK') {
        setSelectedMapPost(null);
        setSelectedTapLocation({
          lat: data.lat,
          lng: data.lng,
          title: `Chinnalapatti Location (${data.lat.toFixed(4)}, ${data.lng.toFixed(4)})`,
        });
      } else if (data.type === 'MAP_READY') {
        syncMapData();
      }
    } catch (err) {
      console.warn('Map message error:', err);
    }
  };

  // Web event listener for postMessage
  useEffect(() => {
    if (Platform.OS === 'web') {
      const listener = (event: MessageEvent) => {
        if (event.data && typeof event.data === 'object' && event.data.type) {
          handleMapMessage(JSON.stringify(event.data));
        } else if (typeof event.data === 'string') {
          handleMapMessage(event.data);
        }
      };
      window.addEventListener('message', listener);
      return () => window.removeEventListener('message', listener);
    }
  }, [posts]);

  // Zoom / Recenter helper controls
  const handleZoomIn = () => {
    const code = `if (window.map) { window.map.zoomIn(); } true;`;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage({ type: 'ZOOM_IN' }, '*');
    } else {
      webViewRef.current?.injectJavaScript(code);
    }
  };

  const handleZoomOut = () => {
    const code = `if (window.map) { window.map.zoomOut(); } true;`;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage({ type: 'ZOOM_OUT' }, '*');
    } else {
      webViewRef.current?.injectJavaScript(code);
    }
  };

  const handleRecenter = () => {
    const code = `if (window.map) { window.map.flyTo([${CHINNALAPATTI_CENTER.latitude}, ${CHINNALAPATTI_CENTER.longitude}], 16); } true;`;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage({
        type: 'FLY_TO',
        lat: CHINNALAPATTI_CENTER.latitude,
        lng: CHINNALAPATTI_CENTER.longitude,
        zoom: 16,
      }, '*');
    } else {
      webViewRef.current?.injectJavaScript(code);
    }
  };

  const handleSelectSearchResult = (place: typeof CHINNALAPATTI_PLACES[0]) => {
    setSearchQuery(place.name);
    setIsSearching(false);
    setSelectedTapLocation({
      lat: place.lat,
      lng: place.lng,
      title: place.name,
    });
    setSelectedMapPost(null);

    const code = `if (window.map) { window.map.flyTo([${place.lat}, ${place.lng}], 17); } true;`;
    if (Platform.OS === 'web') {
      iframeRef.current?.contentWindow?.postMessage({
        type: 'FLY_TO',
        lat: place.lat,
        lng: place.lng,
        zoom: 17,
      }, '*');
    } else {
      webViewRef.current?.injectJavaScript(code);
    }
  };

  const handleCreatePostAtLocation = () => {
    if (selectedTapLocation) {
      openCreatePostWithLocation({
        location: selectedTapLocation.title,
        mapCoords: {
          latitude: selectedTapLocation.lat,
          longitude: selectedTapLocation.lng,
        },
      });
    } else {
      setIsCreateModalOpen(true);
    }
  };

  // Google Maps Leaflet HTML
  const mapHtmlContent = useMemo(() => `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; -webkit-tap-highlight-color: transparent; }
    html, body, #map { width: 100%; height: 100%; background: #E5E7EB; overflow: hidden; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    
    /* Custom Pin Base */
    .custom-marker {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 0.2s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    .custom-marker:hover, .custom-marker:active {
      transform: scale(1.18);
    }
    .pin-bubble {
      width: 32px;
      height: 32px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 4px 8px rgba(0,0,0,0.35);
      border: 2px solid #FFFFFF;
      transition: all 0.2s ease;
    }
    .pin-icon {
      transform: rotate(45deg);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #FFFFFF;
      font-size: 14px;
      line-height: 1;
    }
    .pin-selected .pin-bubble {
      transform: rotate(-45deg) scale(1.22);
      border: 3px solid #FFFFFF;
      box-shadow: 0 0 0 4px rgba(255, 255, 255, 0.8), 0 8px 16px rgba(0,0,0,0.45);
      animation: pinPulse 1.6s infinite ease-in-out;
    }
    @keyframes pinPulse {
      0% { box-shadow: 0 0 0 2px rgba(255,255,255,0.9), 0 4px 8px rgba(0,0,0,0.3); }
      50% { box-shadow: 0 0 0 8px rgba(255,255,255,0.4), 0 8px 16px rgba(0,0,0,0.4); }
      100% { box-shadow: 0 0 0 2px rgba(255,255,255,0.9), 0 4px 8px rgba(0,0,0,0.3); }
    }

    /* Tap Marker */
    .tap-bubble {
      width: 34px;
      height: 34px;
      background: #7C3AED;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      display: flex;
      align-items: center;
      justify-content: center;
      border: 2px solid #FFFFFF;
      box-shadow: 0 4px 10px rgba(124, 58, 237, 0.5);
      animation: tapPulse 1.2s infinite alternate;
    }
    @keyframes tapPulse {
      0% { transform: rotate(-45deg) scale(1); }
      100% { transform: rotate(-45deg) scale(1.15); }
    }
    .tap-label {
      background: #1F2937;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 12px;
      white-space: nowrap;
      margin-top: 4px;
      box-shadow: 0 2px 6px rgba(0,0,0,0.3);
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const centerLat = ${CHINNALAPATTI_CENTER.latitude};
    const centerLng = ${CHINNALAPATTI_CENTER.longitude};

    // Google Maps Tile Layers
    const googleRoadmap = L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      attribution: '&copy; Google Maps'
    });

    const googleSatellite = L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
      maxZoom: 20,
      attribution: '&copy; Google Maps Satellite'
    });

    const map = L.map('map', {
      center: [centerLat, centerLng],
      zoom: 16,
      zoomControl: false,
      layers: [googleRoadmap]
    });
    window.map = map;

    let currentMapType = 'roadmap';
    let markersLayer = L.layerGroup().addTo(map);
    let tapMarkerLayer = L.layerGroup().addTo(map);

    function sendToRN(payload) {
      const msg = JSON.stringify(payload);
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(msg);
      } else if (window.parent) {
        window.parent.postMessage(msg, '*');
      }
    }

    // Category styling & icons
    const categoryConfig = {
      issues: { color: '#DC2626', icon: '⚠️' },
      festivals: { color: '#D97706', icon: '✨' },
      announcement: { color: '#2563EB', icon: '📢' },
      news: { color: '#059669', icon: '📰' }
    };

    function renderMarkers(posts, selectedPostId) {
      markersLayer.clearLayers();
      posts.forEach(post => {
        if (!post.lat || !post.lng) return;
        const config = categoryConfig[post.category] || { color: '#4B5563', icon: '📍' };
        const isSelected = selectedPostId === post.id;

        const html = \`
          <div class="custom-marker \${isSelected ? 'pin-selected' : ''}">
            <div class="pin-bubble" style="background-color: \${config.color};">
              <span class="pin-icon">\${config.icon}</span>
            </div>
          </div>
        \`;

        const icon = L.divIcon({
          html: html,
          className: '',
          iconSize: [32, 40],
          iconAnchor: [16, 40]
        });

        const marker = L.marker([post.lat, post.lng], { icon: icon });
        marker.on('click', () => {
          sendToRN({ type: 'PIN_CLICK', postId: post.id });
          map.flyTo([post.lat, post.lng], Math.max(map.getZoom(), 16), { duration: 0.5 });
        });
        markersLayer.addLayer(marker);
      });
    }

    function renderTapMarker(loc) {
      tapMarkerLayer.clearLayers();
      if (!loc) return;

      const html = \`
        <div class="custom-marker" style="align-items: center;">
          <div class="tap-bubble">
            <span class="pin-icon">📍</span>
          </div>
          <div class="tap-label">Tap Location</div>
        </div>
      \`;

      const icon = L.divIcon({
        html: html,
        className: '',
        iconSize: [34, 46],
        iconAnchor: [17, 46]
      });

      const marker = L.marker([loc.lat, loc.lng], { icon: icon });
      tapMarkerLayer.addLayer(marker);
    }

    // Tap to pick location on map
    map.on('click', (e) => {
      sendToRN({
        type: 'MAP_CLICK',
        lat: e.latlng.lat,
        lng: e.latlng.lng
      });
    });

    // Public update function called from React Native
    window.handleDataUpdate = function(data) {
      if (!data) return;

      if (data.mapType && data.mapType !== currentMapType) {
        currentMapType = data.mapType;
        if (currentMapType === 'satellite') {
          map.removeLayer(googleRoadmap);
          map.addLayer(googleSatellite);
        } else {
          map.removeLayer(googleSatellite);
          map.addLayer(googleRoadmap);
        }
      }

      if (data.posts) {
        renderMarkers(data.posts, data.selectedPostId);
      }

      if (data.selectedTapLocation !== undefined) {
        renderTapMarker(data.selectedTapLocation);
      }
    };

    window.addEventListener('message', (event) => {
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data;
        if (data.type === 'UPDATE_MAP_DATA') {
          window.handleDataUpdate(data);
        } else if (data.type === 'ZOOM_IN') {
          map.zoomIn();
        } else if (data.type === 'ZOOM_OUT') {
          map.zoomOut();
        } else if (data.type === 'FLY_TO') {
          map.flyTo([data.lat, data.lng], data.zoom || 16, { duration: 0.8 });
        }
      } catch (e) {}
    });

    sendToRN({ type: 'MAP_READY' });
  </script>
</body>
</html>
  `, []);

  return (
    <SafeAreaView style={styles.safeContainer} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Chinnalapatti Google Map</Text>
          <Text style={styles.headerSubtitle}>
            10.2833° N, 77.9190° E • Real-Time Community Map
          </Text>
        </View>
        <TouchableOpacity
          style={styles.reportButton}
          onPress={() => setIsCreateModalOpen(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.reportButtonText}>Pin Issue</Text>
        </TouchableOpacity>
      </View>

      {/* Search Bar for Village Locations */}
      <View style={styles.searchBarWrapper}>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={16} color="#6B7280" />
          <TextInput
            style={styles.searchInput}
            placeholder="Search Chinnalapatti streets, bus stand, temples..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={(text) => {
              setSearchQuery(text);
              setIsSearching(text.trim().length > 0);
            }}
            onFocus={() => {
              if (searchQuery.trim().length > 0) setIsSearching(true);
            }}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchQuery('');
                setIsSearching(false);
              }}
              style={styles.clearSearchBtn}
            >
              <Ionicons name="close-circle" size={16} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        {/* Live Search Suggestions Dropdown */}
        {isSearching && searchResults.length > 0 && (
          <View style={styles.searchResultsDropdown}>
            {searchResults.map((item, idx) => (
              <TouchableOpacity
                key={idx}
                style={styles.searchResultItem}
                onPress={() => handleSelectSearchResult(item)}
              >
                <Ionicons name="location-sharp" size={16} color="#059669" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.searchResultName}>{item.name}</Text>
                  <Text style={styles.searchResultType}>{item.type} • Chinnalapatti</Text>
                </View>
                <Ionicons name="arrow-forward" size={14} color="#9CA3AF" />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>

      {/* Filter Chips Bar */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {mapFilters.map((f) => {
            const isSelected = mapCategory === f.key;
            return (
              <TouchableOpacity
                key={f.key}
                style={[
                  styles.filterChip,
                  isSelected && styles.filterChipSelected,
                ]}
                onPress={() => {
                  setMapCategory(f.key);
                }}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={f.icon}
                  size={13}
                  color={isSelected ? '#FFFFFF' : VillageTheme.colors.textSecondary}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextSelected,
                  ]}
                >
                  {f.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Main Scrollable View with Static Google Map Container */}

        {/* Real Google Map Container (Fixed, Static Size) */}
        <View style={styles.mapContainerWrapper}>
          <View style={styles.mapContainer}>
            {Platform.OS === 'web' ? (
              <iframe
                ref={iframeRef}
                srcDoc={mapHtmlContent}
                style={{
                  width: '100%',
                  height: '100%',
                  border: 'none',
                }}
                onLoad={() => {
                  setTimeout(() => syncMapData(), 400);
                }}
              />
            ) : (
              <WebView
                ref={webViewRef}
                source={{ html: mapHtmlContent }}
                style={{ width: '100%', height: '100%', backgroundColor: '#E5E7EB' }}
                onMessage={(event) => handleMapMessage(event.nativeEvent.data)}
                javaScriptEnabled={true}
                domStorageEnabled={true}
                scrollEnabled={false}
                onLoadEnd={() => {
                  setTimeout(() => syncMapData(), 300);
                }}
              />
            )}

            {/* Floating Map Zoom & View Controls */}
            <View style={styles.floatingControls}>
              <TouchableOpacity
                style={styles.floatingBtn}
                onPress={handleZoomIn}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={18} color="#1F2937" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.floatingBtn}
                onPress={handleZoomOut}
                activeOpacity={0.8}
              >
                <Ionicons name="remove" size={18} color="#1F2937" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.floatingBtn}
                onPress={handleRecenter}
                activeOpacity={0.8}
              >
                <Ionicons name="locate" size={18} color="#059669" />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.floatingBtn,
                  mapType === 'satellite' && styles.floatingBtnActive,
                ]}
                onPress={() => {
                  setMapType(mapType === 'roadmap' ? 'satellite' : 'roadmap');
                }}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={mapType === 'satellite' ? 'earth' : 'map'}
                  size={16}
                  color={mapType === 'satellite' ? '#FFFFFF' : '#1F2937'}
                />
              </TouchableOpacity>
            </View>

            {/* Map Tap / Selected Location Action Overlay */}
            {selectedTapLocation && (
              <View style={styles.tapLocationOverlay}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tapLocationTitle} numberOfLines={1}>
                    📍 {selectedTapLocation.title}
                  </Text>
                  <Text style={styles.tapLocationCoords}>
                    {selectedTapLocation.lat.toFixed(5)}° N, {selectedTapLocation.lng.toFixed(5)}° E
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.useLocationBtn}
                  onPress={handleCreatePostAtLocation}
                  activeOpacity={0.8}
                >
                  <Ionicons name="add-circle" size={15} color="#FFFFFF" />
                  <Text style={styles.useLocationBtnText}>Post Here</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.dismissLocationBtn}
                  onPress={() => setSelectedTapLocation(null)}
                >
                  <Ionicons name="close" size={16} color="#6B7280" />
                </TouchableOpacity>
              </View>
            )}
          </View>

          {/* Map Legend */}
          <View style={styles.legendContainer}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: VillageTheme.colors.announcement.primary }]} />
              <Text style={styles.legendText}>📢 Announcement</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: VillageTheme.colors.news.primary }]} />
              <Text style={styles.legendText}>📰 News</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: VillageTheme.colors.issues.primary }]} />
              <Text style={styles.legendText}>⚠️ Issue</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: VillageTheme.colors.festivals.primary }]} />
              <Text style={styles.legendText}>✨ Festival</Text>
            </View>
          </View>
        </View>

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Selected Pin Detail Card (Variable Height according to message content) */}
        {selectedMapPost ? (
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <View
                style={[
                  styles.detailCategoryPill,
                  { backgroundColor: getPinColor(selectedMapPost.category) },
                ]}
              >
                <Ionicons
                  name={getPinIcon(selectedMapPost.category) as any}
                  size={11}
                  color="#FFFFFF"
                />
                <Text style={styles.detailCategoryText}>
                  {selectedMapPost.category.toUpperCase()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedMapPost(null)}
                style={styles.detailCloseBtn}
              >
                <Ionicons name="close" size={18} color={VillageTheme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Post Title */}
            <Text style={styles.detailTitle}>
              {selectedMapPost.title}
            </Text>

            {/* Post Message / Content */}
            <Text style={styles.detailContent}>
              {selectedMapPost.content}
            </Text>

            {/* Location & GPS Info */}
            <View style={styles.detailMetaRow}>
              <Ionicons name="location" size={13} color={VillageTheme.colors.primary} />
              <Text style={styles.detailLocationText}>
                {selectedMapPost.location}
                {selectedMapPost.mapCoords?.latitude !== undefined && selectedMapPost.mapCoords?.longitude !== undefined
                  ? ` • (${selectedMapPost.mapCoords.latitude.toFixed(4)}, ${selectedMapPost.mapCoords.longitude.toFixed(4)})`
                  : ''}
              </Text>
            </View>

            {selectedMapPost.category === 'issues' && selectedMapPost.status && (
              <View style={styles.detailStatusRow}>
                <Text style={styles.detailStatusLabel}>
                  Status:{' '}
                  <Text
                    style={[
                      styles.detailStatusVal,
                      selectedMapPost.status === 'resolved' && { color: '#059669' },
                      selectedMapPost.status === 'in-progress' && { color: '#D97706' },
                    ]}
                  >
                    {selectedMapPost.status.toUpperCase()}
                  </Text>
                </Text>
              </View>
            )}

            {selectedMapPost.category === 'festivals' && selectedMapPost.eventDate && (
              <View style={styles.detailFestivalRow}>
                <Ionicons name="calendar-outline" size={13} color="#6B21A8" />
                <Text style={styles.detailFestivalDate}>{selectedMapPost.eventDate}</Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.detailActionsRow}>
              <TouchableOpacity
                style={styles.commentPinBtn}
                onPress={() => setActiveCommentPost(selectedMapPost)}
                activeOpacity={0.7}
              >
                <Ionicons name="chatbubbles-outline" size={16} color={VillageTheme.colors.primary} />
                <Text style={styles.commentPinBtnText}>
                  {selectedMapPost.commentsCount} Comments
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.viewFeedBtn}
                onPress={() => handleOpenFeed(selectedMapPost.category)}
              >
                <Text style={styles.viewFeedBtnText}>Open in Feed</Text>
                <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
              </TouchableOpacity>

              {canUserDeletePost(selectedMapPost, currentUser) && (
                <TouchableOpacity
                  style={styles.deletePinBtn}
                  onPress={() => {
                    deletePost(selectedMapPost.id);
                  }}
                >
                  <Ionicons name="trash-outline" size={14} color="#DC2626" />
                  <Text style={styles.deletePinBtnText}>Delete</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        ) : (
          <View style={styles.tapHintCard}>
            <Ionicons name="map-outline" size={20} color="#059669" />
            <View style={{ flex: 1 }}>
              <Text style={styles.tapHintTitle}>Tap anywhere on Chinnalapatti Google Map</Text>
              <Text style={styles.tapHintText}>
                Tap any marker to read the full post, or tap anywhere on the streets to pin an issue or festival at that exact location.
              </Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: VillageTheme.colors.background,
  },
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 90,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
  },
  headerSubtitle: {
    fontSize: 12,
    color: VillageTheme.colors.textMuted,
    marginTop: 1,
  },
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: VillageTheme.colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  reportButtonText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  searchBarWrapper: {
    paddingHorizontal: 16,
    paddingBottom: 6,
    zIndex: 10,
    position: 'relative',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#1F2937',
    paddingVertical: 4,
  },
  clearSearchBtn: {
    padding: 2,
  },
  searchResultsDropdown: {
    position: 'absolute',
    top: 44,
    left: 16,
    right: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
    zIndex: 99,
    maxHeight: 1000,
  },
  searchResultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
  },
  searchResultName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1F2937',
  },
  searchResultType: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  filterBar: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: VillageTheme.colors.borderLight,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 6,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: VillageTheme.colors.surface,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  filterChipSelected: {
    backgroundColor: VillageTheme.colors.primary,
    borderColor: VillageTheme.colors.primary,
  },
  filterChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  filterChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  mapContainerWrapper: {
    padding: 12,
  },
  mapContainer: {
    width: '100%',
    height: 360, // Fixed, static height so detail card changes do NOT shrink the map
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2,
    borderColor: '#D1D5DB',
    backgroundColor: '#E5E7EB',
    shadowColor: '#000000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 3,
  },
  floatingControls: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 4,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  floatingBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#F3F4F6',
    backgroundColor: '#FFFFFF',
  },
  floatingBtnActive: {
    backgroundColor: '#059669',
  },
  tapLocationOverlay: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.96)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
    elevation: 5,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  tapLocationTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1F2937',
  },
  tapLocationCoords: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 1,
  },
  useLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#059669',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  useLocationBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  dismissLocationBtn: {
    padding: 4,
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: VillageTheme.colors.surface,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    marginTop: 8,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    color: VillageTheme.colors.textSecondary,
    fontWeight: '600',
  },
  detailCard: {
    marginHorizontal: 12,
    marginBottom: 12,
    backgroundColor: VillageTheme.colors.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: VillageTheme.colors.border,
    shadowColor: '#000000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    elevation: 2,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailCategoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  detailCategoryText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.5,
  },
  detailCloseBtn: {
    padding: 4,
  },
  detailTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: VillageTheme.colors.textPrimary,
    lineHeight: 20,
    marginBottom: 6,
  },
  detailContent: {
    fontSize: 13,
    color: VillageTheme.colors.textSecondary,
    lineHeight: 18,
    marginBottom: 10,
  },
  detailMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 6,
  },
  detailLocationText: {
    fontSize: 12,
    color: VillageTheme.colors.textSecondary,
    fontWeight: '600',
    flex: 1,
  },
  detailStatusRow: {
    marginBottom: 6,
  },
  detailStatusLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: VillageTheme.colors.textSecondary,
  },
  detailStatusVal: {
    fontWeight: '800',
  },
  detailFestivalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FAF5FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 8,
    alignSelf: 'flex-start',
  },
  detailFestivalDate: {
    fontSize: 11,
    fontWeight: '700',
    color: '#6B21A8',
  },
  detailActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: VillageTheme.colors.borderLight,
  },
  commentPinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#86EFAC',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  commentPinBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: VillageTheme.colors.primary,
  },
  viewFeedBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: VillageTheme.colors.primary,
    paddingVertical: 7,
    borderRadius: 8,
  },
  viewFeedBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  deletePinBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  deletePinBtnText: {
    color: '#DC2626',
    fontSize: 11,
    fontWeight: '700',
  },
  tapHintCard: {
    marginHorizontal: 12,
    marginBottom: 12,
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  tapHintTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#166534',
    marginBottom: 2,
  },
  tapHintText: {
    fontSize: 11,
    color: '#15803D',
    lineHeight: 16,
  },
});
