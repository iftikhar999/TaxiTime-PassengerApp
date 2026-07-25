// Google Maps dark style shared across screens that render a MapView.
// Originally inlined in HomeScreen.tsx; extracted so driver-tracking screens
// (DriverAssigned / DriverArrived / RideInProgress) can match the same palette.
export const darkMapStyle = [
  {elementType: 'geometry', stylers: [{color: '#17223b'}]},
  {elementType: 'labels.text.fill', stylers: [{color: '#8ec3b9'}]},
  {elementType: 'labels.text.stroke', stylers: [{color: '#17223b'}]},
  {featureType: 'administrative.locality', elementType: 'labels.text.fill', stylers: [{color: '#d59563'}]},
  {featureType: 'road', elementType: 'geometry', stylers: [{color: '#38445e'}]},
  {featureType: 'road', elementType: 'geometry.stroke', stylers: [{color: '#1f2b45'}]},
  {featureType: 'road.highway', elementType: 'geometry', stylers: [{color: '#4f5e7a'}]},
  {featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{color: '#1f2b45'}]},
  {featureType: 'water', elementType: 'geometry', stylers: [{color: '#0e1626'}]},
  {featureType: 'water', elementType: 'labels.text.fill', stylers: [{color: '#4e6d70'}]},
  {featureType: 'poi', stylers: [{visibility: 'off'}]},
  {featureType: 'transit', stylers: [{visibility: 'off'}]},
];
