import { useAuth } from '@/context/AuthContext';
import { Barber, getBarbers, getServices, seedInitialData, Service } from '@/services/bookingService';
import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function HomeScreen() {
  const { user } = useAuth();
  const [services, setServices] = useState<Service[]>([]);
  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = async () => {
    try {
      await seedInitialData();
      const [s, b] = await Promise.all([getServices(), getBarbers()]);
      setServices(s);
      setBarbers(b);
    } catch (err) {
      console.log('Error loading data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  if (loading) {
    return (
      <View style={styles.loadingView}>
        <ActivityIndicator size="large" color="#e94560" />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#e94560" />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.headerGreeting}>
              Hello, {user?.displayName?.split(' ')[0] || 'Guest'} 👋
            </Text>
            <Text style={styles.headerShop}>SmootheFade Away</Text>
          </View>
          <View style={styles.headerIcon}>
            <Text style={styles.headerIconText}>✂</Text>
          </View>
        </View>

        {/* Book Now Banner */}
        <TouchableOpacity style={styles.banner} onPress={() => router.push('/(tabs)/book')}>
          <View>
            <Text style={styles.bannerTitle}>Book an Appointment</Text>
            <Text style={styles.bannerSub}>Fresh cuts, great vibes</Text>
          </View>
          <Text style={styles.bannerArrow}>→</Text>
        </TouchableOpacity>

        {/* Services */}
        <Text style={styles.sectionTitle}>Our Services</Text>
        <View style={styles.servicesGrid}>
          {services.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.serviceCard}
              onPress={() => router.push('/(tabs)/book')}
            >
              <Text style={styles.serviceEmoji}>
                {item.category === 'Haircut' ? '✂' :
                 item.category === 'Home' ? '🏠' :
                 item.category === 'Beard' ? '🪒' :
                 item.category === 'Shave' ? '🪒' :
                 item.category === 'Package' ? '⭐' : '✂'}
              </Text>
              <Text style={styles.serviceName}>{item.name}</Text>
              <Text style={styles.servicePrice}>₱{item.price}</Text>
              <Text style={styles.serviceDuration}>{item.duration} min</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Barbers */}
        <Text style={styles.sectionTitle}>Meet Our Barbers</Text>
        {barbers.map((barber) => (
          <View key={barber.id} style={styles.barberCard}>
            <View style={styles.barberAvatar}>
              <Text style={styles.barberAvatarText}>
                {barber.fullName.charAt(0)}
              </Text>
            </View>
            <View style={styles.barberInfo}>
              <Text style={styles.barberName}>{barber.fullName}</Text>
              <Text style={styles.barberBio} numberOfLines={2}>{barber.bio}</Text>
              <Text style={styles.barberRating}>⭐ {barber.rating} ({barber.totalReviews} reviews)</Text>
            </View>
          </View>
        ))}

        {/* Shop Info */}
        <View style={styles.infoCard}>
          <Text style={styles.infoTitle}>📍 Shop Info</Text>
          <Text style={styles.infoText}>Bread Village, Buhangin, Davao City</Text>
          <Text style={styles.infoText}>📞 +63 907 907 7851</Text>
          <Text style={styles.infoText}>🕐 Mon-Sat: 9AM - 7PM</Text>
          <Text style={styles.infoText}>🕐 Sunday: 10AM - 5PM</Text>
        </View>

        <View style={{ height: 20 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0f0f0f',
  },
  container: {
    flex: 1,
    backgroundColor: '#0f0f0f',
  },
  loadingView: {
    flex: 1,
    backgroundColor: '#0f0f0f',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    color: '#888',
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingBottom: 8,
  },
  headerGreeting: {
    fontSize: 14,
    color: '#888',
  },
  headerShop: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  headerIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerIconText: {
    fontSize: 20,
    color: '#fff',
  },
  banner: {
    backgroundColor: '#e94560',
    margin: 16,
    borderRadius: 12,
    padding: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bannerTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  bannerSub: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.8)',
  },
  bannerArrow: {
    fontSize: 24,
    color: '#fff',
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#fff',
    paddingHorizontal: 16,
    marginBottom: 12,
    marginTop: 8,
  },
  servicesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
    gap: 10,
    marginBottom: 16,
  },
  serviceCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    width: '47%',
    borderWidth: 1,
    borderColor: '#2a2a2a',
  },
  serviceEmoji: {
    fontSize: 26,
    marginBottom: 8,
  },
  serviceName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  servicePrice: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#e94560',
    marginBottom: 2,
  },
  serviceDuration: {
    fontSize: 12,
    color: '#666',
  },
  barberCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 14,
    marginHorizontal: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a2a',
    gap: 12,
  },
  barberAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#e94560',
    justifyContent: 'center',
    alignItems: 'center',
  },
  barberAvatarText: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
  },
  barberInfo: {
    flex: 1,
  },
  barberName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 3,
  },
  barberBio: {
    fontSize: 12,
    color: '#888',
    marginBottom: 4,
    lineHeight: 17,
  },
  barberRating: {
    fontSize: 12,
    color: '#f5a623',
  },
  infoCard: {
    backgroundColor: '#1e1e1e',
    borderRadius: 10,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#2a2a2a',
    gap: 6,
  },
  infoTitle: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 6,
  },
  infoText: {
    fontSize: 13,
    color: '#aaa',
    lineHeight: 20,
  },
});
