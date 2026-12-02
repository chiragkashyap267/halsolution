module.exports = {
  content: ['./*.html', './*.js', './admin/*.{php,js}', './articles/*.html'],
  theme: { extend: {
    fontFamily: { sans: ['Poppins', 'sans-serif'], hand: ['Caveat', 'cursive'] },
    colors: { hal: { 50:'#ECFEFF',100:'#CFFAFE',200:'#A5F3FC',300:'#67E8F9',400:'#22D3EE',500:'#06B6D4',600:'#0891B2',700:'#0E7490',800:'#155E75',900:'#0A66C2',950:'#073B66',accent:'#FACC15' } },
    animation: { marquee:'marquee 25s linear infinite',blob:'blob 7s infinite',shine:'shine 2s infinite' },
    keyframes: {
      marquee: {'0%':{transform:'translateX(0%)'},'100%':{transform:'translateX(-100%)'}},
      blob: {'0%,100%':{transform:'translate(0,0) scale(1)'},'33%':{transform:'translate(30px,-50px) scale(1.1)'},'66%':{transform:'translate(-20px,20px) scale(.9)'}},
      shine: {'0%':{backgroundPosition:'200% center'},'100%':{backgroundPosition:'-200% center'}}
    }
  }}
};
