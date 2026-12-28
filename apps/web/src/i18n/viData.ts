/** Vietnamese names and texts of game data (units, buildings, technologies, campaign, progression). */
export const VI_DATA: Record<string, string> = {
  // ------------------------------------------------------------ units
  Rifleman: 'Lính súng trường',
  'Cheap infantry. Strong vs infantry, weak vs armor.': 'Bộ binh rẻ. Mạnh với bộ binh, yếu với xe bọc thép.',
  'Anti-Tank Soldier': 'Lính chống tăng',
  'Rocket infantry. Strong vs vehicles.': 'Bộ binh mang rocket. Mạnh với xe.',
  'Recon Vehicle': 'Xe trinh sát',
  'Fast light vehicle for scouting and raiding.': 'Xe nhẹ, nhanh, dùng để trinh sát và đánh tập kích.',
  APC: 'Xe thiết giáp chở quân',
  'Armored carrier with heavy machine gun. Carries 5 infantry. Anti-infantry.':
    'Xe bọc thép có súng máy hạng nặng. Chở 5 bộ binh. Chống bộ binh.',
  'Main Battle Tank': 'Xe tăng chủ lực',
  'Core battle tank. Strong vs vehicles and buildings; its shells also hit enemies around the target.': 'Xe tăng chủ lực. Mạnh với xe và công trình; đạn nổ lan trúng cả địch đứng quanh mục tiêu.',
  'Heavy Tank': 'Xe tăng hạng nặng',
  'Slow, heavily armored tank whose shells explode over a wide area. Requires Research Center.': 'Xe tăng chậm, giáp rất dày, đạn nổ lan rộng. Cần Trung tâm nghiên cứu.',
  'Aircraft Carrier': 'Tàu sân bay',
  'Floating airfield. Its 4 jets strike land, ships, submarines, soldiers and aircraft up to 28 tiles away, then land on deck to rearm. Lost jets are replaced. Water only.': 'Sân bay nổi. 4 máy bay trên boong đánh được mặt đất, bộ binh, tàu, tàu ngầm và máy bay trong 28 ô, rồi về đáp để nạp đạn. Máy bay mất sẽ được bù. Chỉ đi trên nước.',
  'Escort Frigate': 'Tàu hộ tống',
  'Escort with guided missiles against aircraft, ships and submarines. Right-click an Aircraft Carrier to sail with it. Water only.': 'Bắn tên lửa diệt máy bay, tàu và tàu ngầm. Chuột phải vào Tàu sân bay để đi hộ tống. Chỉ đi trên nước.',
  'Carrier Jet': 'Tiêm kích hạm',
  'Multirole jet of an Aircraft Carrier.': 'Máy bay đa năng của Tàu sân bay.',
  'Surge Operations': 'Xuất kích dồn dập',
  'The deck crew works twice as fast for 15 s: jets rearm, take off and are replaced sooner.': 'Boong tàu làm việc nhanh gấp đôi trong 15 giây: nạp đạn, cất cánh và bù máy bay nhanh hơn.',
  'Defensive Screen': 'Lá chắn tên lửa',
  'The missile crew loads 80% faster for 8 s and reaches 2 tiles further.': 'Nạp tên lửa nhanh hơn 80% trong 8 giây, tầm bắn xa thêm 2 ô.',
  'Full Thrust': 'Tăng lực tối đa',
  'Full thrust for 5 s: 50% faster.': 'Tăng lực hết cỡ trong 5 giây: nhanh hơn 50%.',
  'Mobile SAM': 'Xe phòng không',
  'Drives along with the army and shoots down aircraft within 9 tiles, also while moving. Cannot attack the ground.': 'Đi cùng quân, bắn rơi máy bay trong vòng 9 ô, vừa chạy vừa bắn được. Không đánh được mặt đất.',
  'Radar Lock': 'Khóa radar',
  'Tracks aircraft with full power for 8 s: +3 range and 50% faster fire.': 'Dồn hết công suất bám máy bay trong 8 giây: tầm bắn +3, bắn nhanh hơn 50%.',
  'Mobile Artillery': 'Pháo tự hành',
  'Long range splash artillery. Vulnerable up close.': 'Pháo tầm xa, nổ lan. Yếu khi bị áp sát.',
  'Attack Helicopter': 'Trực thăng tấn công',
  'Fast air unit. Flies over terrain. Strong vs armor.': 'Máy bay nhanh, bay qua mọi địa hình. Mạnh với xe bọc thép.',
  'Recon Drone': 'Drone trinh sát',
  'Unarmed drone with very large vision radius.': 'Drone không vũ khí, tầm nhìn rất rộng.',
  Sniper: 'Lính bắn tỉa',
  'Long-range marksman. Fells most infantry with one shot from far away; useless against armor.':
    'Xạ thủ tầm xa. Một phát hạ gần hết các loại bộ binh từ rất xa; vô dụng với xe bọc thép.',
  Medic: 'Quân y',
  'Unarmed. Heals nearby wounded infantry.': 'Không vũ khí. Chữa bộ binh bị thương ở gần.',
  Engineer: 'Công binh',
  'Unarmed. Repairs nearby vehicles and buildings for free. Right-click an enemy building to capture it.':
    'Không vũ khí. Sửa xe và công trình ở gần miễn phí. Chuột phải vào nhà địch để chiếm.',
  'Ranger (Special Forces)': 'Biệt kích (Đặc nhiệm)',
  'Western Alliance only. Elite, fast infantry with heavy rifles.':
    'Chỉ Liên minh phương Tây. Bộ binh tinh nhuệ, nhanh, súng mạnh.',
  'Rocket Launcher (MLRS)': 'Pháo phản lực (MLRS)',
  'Eastern Legion only. Saturation rocket artillery with a wide, incendiary blast.':
    'Chỉ Quân đoàn phương Đông. Pháo rocket bắn trùm, nổ rộng và gây cháy.',
  Gunship: 'Trực thăng vũ trang',
  'Pacific Technology only. Heavy helicopter with rotary cannons, shreds infantry.':
    'Chỉ Công nghệ Thái Bình Dương. Trực thăng nặng với pháo quay, càn quét bộ binh.',
  'Light Tank': 'Xe tăng hạng nhẹ',
  'Desert Corps only. Fast raider tank for flanking and harassment.':
    'Chỉ Quân đoàn Sa mạc. Xe tăng nhanh để đánh vu hồi và quấy rối.',
  'Infantry Fighting Vehicle': 'Xe chiến đấu bộ binh',
  'Iron Republic only. Armored autocannon carrier.':
    'Chỉ Cộng hòa Sắt. Xe bọc thép có pháo tự động.',
  'Transport Helicopter': 'Trực thăng vận tải',
  'Unarmed. Flies 6 infantry over any terrain; unload anywhere on open ground.':
    'Không vũ khí. Chở 6 bộ binh bay qua mọi địa hình; thả quân ở bất kỳ chỗ đất trống nào.',
  'Fighter Jet': 'Tiêm kích',
  'Very fast air-superiority jet. Hunts helicopters, drones and bombers; cannot attack the ground.':
    'Máy bay chiến đấu rất nhanh, giành ưu thế trên không. Săn trực thăng, drone và oanh tạc cơ; không đánh được mặt đất.',
  Bomber: 'Oanh tạc cơ',
  'Heavy bomber: flies over the target, drops its whole load of three bombs and returns to the airfield, where it takes on fuel and bombs for 10 s before it can strike again. Needs fighter or SAM cover.':
    'Máy bay ném bom hạng nặng: bay qua mục tiêu, thả hết 3 quả bom rồi tự quay về sân bay, nạp nhiên liệu và bom trong 10 giây mới đánh tiếp được. Cần tiêm kích hoặc SAM yểm trợ.',
  'Mobile Command Vehicle': 'Xe chỉ huy cơ động (MCV)',
  'Unarmed. Deploys into a Headquarters where it stands (U) to start a forward base anywhere.':
    'Không vũ khí. Triển khai thành Sở chỉ huy ngay tại chỗ (U) để lập căn cứ tiền tuyến ở bất kỳ đâu.',
  'Long-range Missile System': 'Hệ thống tên lửa tầm xa',
  'Strikes ground targets 20 tiles away with incendiary missiles. Needs spotters (radar, scouts) to see that far; helpless up close.':
    'Bắn tên lửa gây cháy vào mục tiêu mặt đất cách 20 ô. Cần radar / trinh sát để thấy xa; không tự vệ được khi bị áp sát.',
  'Patrol Boat': 'Tàu tuần tra',
  'Fast gunboat. Machine guns hit infantry and light vehicles; depth charges and sonar hunt submarines. Water only.':
    'Pháo hạm nhanh. Súng máy bắn bộ binh và xe nhẹ; bom chìm và sonar săn tàu ngầm. Chỉ đi trên nước.',
  'Landing Craft': 'Tàu đổ bộ',
  'Unarmed transport: 6 seats (infantry 1, vehicle 3). Unload (U) next to a beach.':
    'Tàu chở quân không vũ khí: 6 chỗ (bộ binh 1, xe 3). Thả quân (U) cạnh bãi biển.',
  Submarine: 'Tàu ngầm',
  'Hidden under water; torpedoes sink ships. Revealed by nearby sonar (Patrol Boats) or when it fires.':
    'Ẩn dưới nước; ngư lôi đánh chìm tàu. Bị lộ khi có sonar (Tàu tuần tra) ở gần hoặc khi phóng.',
  Destroyer: 'Tàu khu trục',
  'Armored warship. Its deck gun shells the coast from 13 tiles away. Requires Research Center.':
    'Chiến hạm bọc thép. Pháo boong nã vào bờ từ cách 13 ô. Cần Trung tâm nghiên cứu.',

  // ------------------------------------------------------------ buildings
  Headquarters: 'Sở chỉ huy',
  'Command center. Small credit income. Losing it is fatal in Decapitation.':
    'Trung tâm chỉ huy. Có ít thu nhập. Mất nó là thua ở chế độ Chặt đầu.',
  'Power Plant': 'Nhà máy điện',
  'Generates 100 power.': 'Sản xuất 100 điện.',
  'Resource Extractor': 'Máy khai thác',
  'Ore Truck': 'Xe chở quặng',
  'Drives on its own between its extractor and the Headquarters. Ore is money only once it arrives; whoever destroys a loaded truck gets half of the load. Replaced for free after 30 s.':
    'Tự chạy giữa máy khai thác và Sở chỉ huy. Quặng chỉ thành tiền khi về tới nơi; ai phá xe đang chở sẽ được một nửa số quặng. Mất xe thì 30 giây sau có xe mới miễn phí.',
  'Full Throttle': 'Hết ga',
  'Drives 40% faster for 6 s.': 'Chạy nhanh hơn 40% trong 6 giây.',
  'Extracts credits from ore within 5 tiles. Each field is limited: put extractors at different fields. When the ore is used up it still gives 40%. Every further extractor makes all of them earn 15% more (up to 5).':
    'Đào quặng trong bán kính 5 ô ra tiền. Mỗi mỏ có hạn: hãy đặt máy ở nhiều mỏ khác nhau. Hết quặng vẫn còn 40% thu nhập. Mỗi máy xây thêm giúp tất cả kiếm thêm 15% (tính tối đa 5 máy).',
  Barracks: 'Doanh trại',
  'Trains infantry.': 'Huấn luyện bộ binh.',
  'War Factory': 'Nhà máy chiến xa',
  'Builds armored vehicles and artillery.': 'Sản xuất xe bọc thép và pháo.',
  Airfield: 'Sân bay',
  'Naval Yard': 'Xưởng tàu',
  'Shipyard on the shore. Builds Patrol Boats and Destroyers that sail on water.':
    'Xưởng đóng tàu ven bờ. Sản xuất Tàu tuần tra và Tàu khu trục đi trên nước.',
  'Builds helicopters, jets and drones. Jets take off from its runway and come back to land.':
    'Sản xuất trực thăng, máy bay và drone. Máy bay cất cánh từ đường băng ở đây và quay về hạ cánh.',
  'Research Center': 'Trung tâm nghiên cứu',
  'Unlocks Heavy Tank and Mobile Artillery.': 'Mở khóa xe tăng hạng nặng, pháo tự hành và công nghệ.',
  'Defense Turret': 'Tháp pháo phòng thủ',
  'Anti-ground cannon turret.': 'Tháp pháo bắn mục tiêu mặt đất.',
  'SAM Site': 'Bệ tên lửa phòng không (SAM)',
  'Surface-to-air missile launcher.': 'Bệ phóng tên lửa đất đối không.',
  'Radar Station': 'Trạm radar',
  'Shows the whole map while it has power. Without enough power (or when stunned) it only sees 20 tiles around itself.':
    'Có điện là thấy toàn bản đồ. Thiếu điện (hoặc bị choáng) thì chỉ thấy 20 ô quanh trạm.',
  Wall: 'Tường',
  'Cheap, sturdy concrete wall that blocks ground units. Click one end, then the other; Shift+click to go on from there.':
    'Tường bê tông rẻ, chắc, chặn quân mặt đất. Bấm một đầu rồi bấm đầu kia; giữ Shift + bấm để xây tiếp từ đó.',
  'Missile Launcher': 'Bệ tên lửa',
  'Long-range missile battery. Outranges tanks and also fires at aircraft on its own; a SAM Site is better against them.':
    'Bệ tên lửa tầm xa. Bắn xa hơn xe tăng và tự bắn cả máy bay; diệt máy bay tốt nhất vẫn là Bệ SAM.',
  'Missile Silo': 'Hầm phóng tên lửa',
  'Superweapon. Launches a ballistic missile every 6 minutes; everyone sees the countdown.':
    'Siêu vũ khí. Cứ 6 phút phóng một tên lửa đạn đạo; mọi người đều thấy đồng hồ đếm ngược.',
  // ------------------------------------------------------------ unit abilities (v0.25)
  'Dig In': 'Đào công sự',
  'Takes cover for 15 s: half damage, +1 range. Moving ends it.': 'Ẩn nấp 15 giây: chỉ nhận nửa sát thương, tầm bắn +1. Di chuyển là mất.',
  'Tandem Rocket': 'Rocket xuyên giáp',
  'One heavy rocket with extra range against a vehicle or building.': 'Một quả rocket nặng bắn xa hơn, đánh xe hoặc công trình.',
  Camouflage: 'Ngụy trang',
  'Invisible for 20 s unless an enemy comes close. Each shot gives the position away for a moment.': 'Tàng hình 20 giây trừ khi địch tới gần. Mỗi phát bắn làm lộ vị trí trong chốc lát.',
  'Emergency Aid': 'Cấp cứu',
  'Heals 60 HP to all infantry within 4 tiles and puts out fires.': 'Hồi 60 máu cho mọi bộ binh trong 4 ô và dập lửa.',
  'Field Overhaul': 'Đại tu dã chiến',
  'Repairs 200 HP to all vehicles and buildings within 3 tiles.': 'Sửa 200 máu cho mọi xe và công trình trong 3 ô.',
  'Stun Grenade': 'Lựu đạn choáng',
  'Stuns infantry for 4 s: they neither move nor shoot.': 'Làm choáng bộ binh 4 giây: không đi, không bắn được.',
  'Paint Target': 'Đánh dấu mục tiêu',
  'Marks enemies in an area for 10 s: they take 30% more damage from everyone.': 'Đánh dấu địch trong một vùng 10 giây: nhận thêm 30% sát thương từ mọi nguồn.',
  'Smoke Launchers': 'Phóng khói',
  'Wraps the vehicle and everyone around it in smoke.': 'Phủ khói quanh xe và những quân đứng gần.',
  'Rapid Fire': 'Bắn nhanh',
  'The crew loads 70% faster for 8 s.': 'Kíp lái nạp đạn nhanh hơn 70% trong 8 giây.',
  Bulwark: 'Khóa giáp',
  'Armor locked for 10 s: 60% less damage taken, half speed.': 'Khóa giáp 10 giây: giảm 60% sát thương nhận vào, tốc độ còn một nửa.',
  Overdrive: 'Tăng tốc',
  'Moves 70% faster for 6 s.': 'Chạy nhanh hơn 70% trong 6 giây.',
  'Firing Position': 'Thế bắn cố định',
  'Digs its heels in for 12 s: +2 range and 40% faster fire. Moving ends it.': 'Đứng chốt 12 giây: tầm bắn +2, bắn nhanh hơn 40%. Di chuyển là mất.',
  Lockdown: 'Phong tỏa',
  'Seals the hull for 12 s: 75% less damage taken. Moving ends it.': 'Đóng kín vỏ xe 12 giây: giảm 75% sát thương nhận vào. Di chuyển là mất.',
  Barrage: 'Pháo dồn dập',
  'Five shells in quick succession over a wide area.': 'Năm quả đạn liên tiếp phủ một vùng rộng.',
  'Full Salvo': 'Bắn hết dàn',
  'Empties all twelve tubes at an area and sets it on fire.': 'Phóng cả mười hai ống vào một vùng và đốt cháy nó.',
  'EMP Missile': 'Tên lửa EMP',
  'Shuts down vehicles, ships and defenses in an area for 7 s.': 'Làm tê liệt xe, tàu và công trình phòng thủ trong một vùng 7 giây.',
  'Rocket Pods': 'Loạt rocket',
  'Eight unguided rockets at an area.': 'Tám quả rocket không điều khiển vào một vùng.',
  'Spin Up': 'Quay hết tốc',
  'Cannons fire twice as fast for 6 s.': 'Súng bắn nhanh gấp đôi trong 6 giây.',
  'Sensor Buoy': 'Phao cảm biến',
  'Drops a buoy that keeps an area in sight for 15 s.': 'Thả phao giữ tầm nhìn một vùng trong 15 giây.',
  Flares: 'Pháo sáng mồi',
  'Decoys for 6 s: 75% less damage taken.': 'Mồi nhử 6 giây: giảm 75% sát thương nhận vào.',
  Afterburner: 'Đốt sau',
  'Flies 60% faster for 6 s and takes 30% less damage.': 'Bay nhanh hơn 60% trong 6 giây và giảm 30% sát thương nhận vào.',
  'Carpet Bombing': 'Rải thảm bom',
  'Flies over the target and drops a line of eight bombs.': 'Bay qua mục tiêu và thả một hàng tám quả bom.',
  'Depth Charges': 'Bom chìm',
  'Heavy damage to every enemy submarine within 4 tiles.': 'Sát thương lớn lên mọi tàu ngầm địch trong 4 ô.',
  Broadside: 'Bắn toàn mạn',
  'Six shells from all guns at one area.': 'Sáu quả đạn từ mọi khẩu pháo vào một vùng.',
  'Smoke Screen': 'Màn khói',
  'Hides the landing in a cloud of smoke.': 'Che cuộc đổ bộ trong màn khói.',
  'Silent Running': 'Lặn im lặng',
  'Invisible even to sonar for 12 s, 30% faster, but cannot fire.': 'Sonar cũng không thấy trong 12 giây, nhanh hơn 30% nhưng không bắn được.',
  // ------------------------------------------------------------ commander powers
  'Tomahawk Salvo': 'Loạt tên lửa Tomahawk',
  'USA. A salvo of cruise missiles, each at its own spot in an explored area. Missile defenses can stop them one by one.':
    'Mỹ. Một loạt tên lửa hành trình, mỗi quả đánh một điểm trong vùng đã khám phá. Phòng thủ tên lửa có thể chặn từng quả.',
  '5 missiles': '5 quả',
  '7 missiles': '7 quả',
  '9 missiles': '9 quả',
  'Thermobaric Barrage': 'Mưa tên lửa nhiệt áp',
  'Russia. Dozens of fire rockets burn down an explored area; whatever they hit keeps burning.':
    'Nga. Hàng chục tên lửa lửa thiêu rụi một vùng đã khám phá; thứ gì trúng sẽ tiếp tục cháy.',
  '18 rockets': '18 quả',
  '24 rockets': '24 quả',
  '32 rockets': '32 quả',
  'Hypersonic Missile': 'Tên lửa siêu vượt âm',
  'China. Strikes an explored area within seconds, too fast for any missile defense.':
    'Trung Quốc. Đánh tới vùng đã khám phá chỉ trong vài giây, quá nhanh để phòng thủ tên lửa chặn được.',
  '1 missile, +35% damage': '1 quả, +35% sát thương',
  '2 missiles, +35% damage': '2 quả, +35% sát thương',
  'SAS Raid': 'Đặc nhiệm SAS đột kích',
  'United Kingdom. SAS troopers parachute into an explored area under cover of smoke, already veterans. Counts toward the unit limit.':
    'Anh. Lính SAS nhảy dù xuống vùng đã khám phá dưới màn khói, có sẵn cấp lão luyện. Tính vào giới hạn quân.',
  '7 SAS troopers': '7 lính SAS',
  '10 SAS troopers, 1 medic': '10 lính SAS, 1 quân y',
  '13 SAS troopers, 1 medic': '13 lính SAS, 1 quân y',
  'Rafale Precision Strike': 'Rafale đánh chính xác',
  'France. Two Rafales release guided bombs: each one picks an enemy in the area, the most valuable first, and follows it.':
    'Pháp. Hai chiếc Rafale thả bom dẫn đường: mỗi quả tự chọn một mục tiêu trong vùng, đắt tiền nhất trước, và bám theo.',
  '6 guided bombs': '6 bom dẫn đường',
  '8 guided bombs': '8 bom dẫn đường',
  '11 guided bombs': '11 bom dẫn đường',
  'Tunnel Ambush': 'Địa đạo phục kích',
  'Vietnam. Dac Cong commandos climb out of hidden tunnels anywhere in an explored area, under cover of smoke. The enemy gets no warning. Counts toward the unit limit.':
    'Việt Nam. Đặc công chui lên từ địa đạo ở bất cứ đâu trong vùng đã khám phá, có màn khói che. Địch không được báo trước. Tính vào giới hạn quân.',
  '6 commandos, 2 AT soldiers': '6 đặc công, 2 lính chống tăng',
  '8 commandos, 3 AT soldiers': '8 đặc công, 3 lính chống tăng',
  '10 commandos, 5 AT soldiers': '10 đặc công, 5 lính chống tăng',
  'Recon Scan': 'Quét trinh sát',
  'Reveals an area anywhere on the map for a while.': 'Soi sáng một vùng bất kỳ trên bản đồ trong một lúc.',
  '12 seconds, radius 8': '12 giây, bán kính 8',
  '20 seconds, radius 11': '20 giây, bán kính 11',
  'Also paints every enemy found: +30% damage': 'Đánh dấu mọi địch bị soi thấy: +30% sát thương',
  '9 bombs': '9 quả bom',
  '13 bombs': '13 quả bom',
  '15 bombs, +25% damage': '15 quả bom, +25% sát thương',
  'Every 6 minutes': '6 phút một lần',
  'Every 5 minutes': '5 phút một lần',
  'Every 5 minutes, +30% damage': '5 phút một lần, +30% sát thương',
  Paradrop: 'Thả lính dù',
  'A transport plane drops troops by parachute on an explored area. Counts toward the unit limit.': 'Máy bay vận tải thả lính dù xuống vùng đã khám phá. Tính vào giới hạn quân.',
  '5 riflemen, 2 AT soldiers': '5 lính súng trường, 2 lính chống tăng',
  '6 riflemen, 3 AT soldiers, 1 medic': '6 lính súng trường, 3 lính chống tăng, 1 quân y',
  'Also drops 2 armored recon vehicles': 'Thả thêm 2 xe trinh sát bọc thép',
  'Drone Swarm': 'Bầy UAV cảm tử',
  'Launches kamikaze drones that fly to an explored area and dive on the enemies there. Air defenses can shoot them down.': 'Phóng bầy UAV cảm tử bay tới vùng đã khám phá và lao vào địch. Phòng không có thể bắn rơi.',
  '5 drones': '5 chiếc',
  '8 drones': '8 chiếc',
  '12 drones': '12 chiếc',
  'Cruise Missile': 'Tên lửa hành trình',
  'Flies low over the ground and hits one spot in an explored area very precisely.': 'Bay thấp sát đất, đánh rất chính xác một điểm trong vùng đã khám phá.',
  '1 missile': '1 quả',
  '2 missiles': '2 quả',
  '3 missiles': '3 quả',
  ICBM: 'Tên lửa ICBM',
  'Superweapon: an intercontinental missile whose warheads separate over the target. Reaches any place on the map, seen or not.': 'Siêu vũ khí: tên lửa liên lục địa tách nhiều đầu đạn trên mục tiêu. Đánh được mọi nơi trên bản đồ, kể cả chỗ chưa khám phá.',
  '3 warheads': '3 đầu đạn',
  '4 warheads': '4 đầu đạn',
  '6 warheads': '6 đầu đạn',
  'Kamikaze Drone': 'UAV cảm tử',
  'Cheap one-way attack drone: flies into a ground target and blows up. Dives by itself on enemies within 6 tiles, except on Hold. Air defenses stop it.': 'UAV tấn công một chiều, rẻ: lao vào mục tiêu mặt đất và phát nổ. Tự bổ nhào khi địch ở trong vòng 6 ô, trừ khi đang Giữ. Phòng không chặn được.',
  'Terminal Dive': 'Bổ nhào',
  'Flies 80% faster for 5 s and takes half damage.': 'Bay nhanh hơn 80% trong 5 giây và chỉ nhận nửa sát thương.',
  'Missile Defense Battery': 'Trạm phòng thủ tên lửa',
  'Fires at aircraft within 11 tiles on its own, and shoots down cruise missiles, ballistic missiles and ICBM warheads aimed within 9 tiles (4 interceptors, one more every 30 s).':
    'Tự bắn máy bay trong 11 ô, và bắn chặn tên lửa hành trình, tên lửa đạn đạo, đầu đạn ICBM nhắm trong 9 ô (4 đạn chặn, 30 giây nạp thêm một quả).',
  Airstrike: 'Không kích',
  'Three bombers drop a carpet of bombs on an explored area.': 'Ba máy bay ném bom rải thảm một vùng đã khám phá.',
  'Ballistic Missile': 'Tên lửa đạn đạo',
  'Superweapon: a huge blast on an explored area. Everyone is warned of the launch.':
    'Siêu vũ khí: vụ nổ cực lớn ở một vùng đã khám phá. Mọi người đều được báo khi phóng.',
  Bunker: 'Lô cốt',
  'Fortified bunker for up to 4 infantry, who fire out safely (damage grows with the garrison). Empty bunkers do not shoot.':
    'Lô cốt cho tối đa 4 bộ binh bắn ra an toàn (càng nhiều quân càng mạnh). Lô cốt trống không bắn.',

  'Field Hospital': 'Bệnh viện dã chiến',
  'Western Alliance and USA only. Heals every friendly infantry unit within 6 tiles.':
    'Chỉ Liên minh phương Tây và Mỹ. Chữa mọi bộ binh phe ta trong 6 ô.',
  'Howitzer Emplacement': 'Trận địa lựu pháo',
  'Eastern Legion, Russia and Vietnam only. Fixed heavy artillery: shells ground targets up to 13 tiles away. Cannot fire up close.':
    'Chỉ Quân đoàn phương Đông, Nga và Việt Nam. Pháo hạng nặng cố định: bắn mục tiêu mặt đất xa tới 13 ô. Không bắn được ở gần.',
  'Repair Bay': 'Trạm sửa chữa',
  'Pacific Technology and China only. Repairs every friendly vehicle, aircraft and building within 5 tiles.':
    'Chỉ Công nghệ Thái Bình Dương và Trung Quốc. Sửa mọi xe, máy bay và công trình phe ta trong 5 ô.',
  'Oil Derrick': 'Giàn khoan dầu',
  'Desert Corps and France only. Pumps 4 credits/s anywhere, no ore needed, never runs dry.':
    'Chỉ Quân đoàn Sa mạc và Pháp. Bơm 4 tiền / giây ở bất kỳ đâu, không cần quặng, không bao giờ cạn.',
  Bastion: 'Pháo đài',
  'Iron Republic and United Kingdom only. Massively armored fortress with a long-barrelled cannon.':
    'Chỉ Cộng hòa Sắt và Anh. Pháo đài bọc giáp cực dày với khẩu pháo nòng dài.',

  // ------------------------------------------------------------ research
  'Composite Armor': 'Giáp composite',
  'Vehicles and artillery gain +20% max HP.': 'Xe và pháo +20% máu tối đa.',
  'Improved Munitions': 'Đạn dược cải tiến',
  'All units and defenses deal +15% damage.': 'Mọi unit và công trình phòng thủ +15% sát thương.',
  'Advanced Optics': 'Quang học tiên tiến',
  'Units gain +25% vision radius.': 'Unit +25% tầm nhìn.',
  'Efficient Extraction': 'Khai thác hiệu quả',
  'Resource Extractors produce +30% credits.': 'Máy khai thác cho +30% tiền.',
  'Combat Medkits': 'Túi cứu thương chiến trường',
  'Western Alliance and USA: infantry gain +25% max HP.': 'Liên minh phương Tây và Mỹ: bộ binh +25% máu tối đa.',
  'Reactive Armor': 'Giáp phản ứng nổ',
  'Eastern Legion, Russia and Vietnam: heavy-armored units take 15% less damage.':
    'Quân đoàn phương Đông, Nga và Việt Nam: unit giáp nặng nhận ít hơn 15% sát thương.',
  'Nano Repair': 'Tự sửa nano',
  'Pacific Technology and China: vehicles and aircraft regenerate 0.5% HP per second.':
    'Công nghệ Thái Bình Dương và Trung Quốc: xe và máy bay hồi 0,5% máu mỗi giây.',
  'Turbo Engines': 'Động cơ tăng áp',
  'Desert Corps and France: vehicles and artillery move 15% faster.': 'Quân đoàn Sa mạc và Pháp: xe và pháo đi nhanh hơn 15%.',
  'Fortified Structures': 'Công trình gia cố',
  'Iron Republic and United Kingdom: all buildings gain +25% max HP.': 'Cộng hòa Sắt và Anh: mọi công trình +25% máu tối đa.',

  // ------------------------------------------------------------ factions & AI personalities
  'Western Alliance': 'Liên minh phương Tây',
  'Balanced Warfare': 'Chiến tranh cân bằng',
  'Eastern Legion': 'Quân đoàn phương Đông',
  'Heavy Firepower': 'Hỏa lực hạng nặng',
  'Pacific Technology': 'Công nghệ Thái Bình Dương',
  'Advanced Technology': 'Công nghệ tiên tiến',
  'Desert Corps': 'Quân đoàn Sa mạc',
  'Rapid Assault': 'Tấn công thần tốc',
  'Iron Republic': 'Cộng hòa Sắt',
  'Defensive Warfare': 'Chiến tranh phòng thủ',

  // ------------------------------------------------------------ nations (v0.28)
  'United States': 'Mỹ',
  'Air Supremacy': 'Làm chủ bầu trời',
  Russia: 'Nga',
  'Massed Armor': 'Thiết giáp áp đảo',
  China: 'Trung Quốc',
  'Long-range Firepower': 'Hỏa lực tầm xa',
  'United Kingdom': 'Anh',
  'Unbreakable Defense': 'Phòng thủ kiên cố',
  France: 'Pháp',
  'Fast Expedition': 'Viễn chinh thần tốc',
  Vietnam: 'Việt Nam',
  "People's War": 'Chiến tranh nhân dân',
  'USA. Thick composite armor and a 120 mm gun. Expensive.': 'Mỹ. Giáp composite dày và pháo 120 mm. Đắt.',
  'USA. Stealth air-superiority fighter with heavier missiles. Cannot attack the ground.':
    'Mỹ. Tiêm kích tàng hình chiếm ưu thế trên không, tên lửa mạnh hơn. Không đánh được mặt đất.',
  'USA. Tough tank hunter with Hellfire missiles.': 'Mỹ. Trực thăng diệt tăng lì đòn với tên lửa Hellfire.',
  'USA. Stealth flying wing with an enormous bomb load. The most expensive aircraft of all.':
    'Mỹ. Máy bay cánh bay tàng hình mang lượng bom khổng lồ. Đắt nhất trong mọi máy bay.',
  'Navy SEAL': 'Đặc nhiệm Navy SEAL',
  'USA. Special forces: fast, and accurate at every distance.': 'Mỹ. Đặc nhiệm: nhanh và bắn chuẩn ở mọi cự ly.',
  'Russia. Cheap, low tank with reactive armor; fires guided missiles through its barrel.':
    'Nga. Xe tăng thấp, rẻ, giáp phản ứng nổ; bắn được tên lửa có điều khiển qua nòng.',
  'Russia. Very agile stealth fighter with a strong airframe. Cannot attack the ground.':
    'Nga. Tiêm kích tàng hình rất cơ động, khung chắc. Không đánh được mặt đất.',
  'Russia. Two rotors above each other: fast and hard to bring down.':
    'Nga. Hai cánh quạt chồng nhau: nhanh và khó bắn hạ.',
  'Russia. Thermobaric rockets on a tank hull burn down everything in an area. Short range.':
    'Nga. Rocket nhiệt áp trên thân xe tăng, thiêu rụi cả một vùng. Tầm ngắn.',
  Spetsnaz: 'Đặc nhiệm Spetsnaz',
  'Russia. Assault troops with steel visors: tough, but slower.':
    'Nga. Lính xung kích đội mũ có mặt nạ thép: lì đòn nhưng chậm hơn.',
  'China. Hard-hitting 125 mm gun and a strong engine, thinner sides.':
    'Trung Quốc. Pháo 125 mm rất mạnh, động cơ khỏe, giáp hông mỏng hơn.',
  'J-20 Mighty Dragon': 'J-20 Uy Long',
  'China. Stealth fighter with long-range missiles. Cannot attack the ground.':
    'Trung Quốc. Tiêm kích tàng hình mang tên lửa tầm xa. Không đánh được mặt đất.',
  'Z-10 Thunderbolt': 'Z-10 Phích Lịch',
  'China. Slim, cheap attack helicopter for large formations.':
    'Trung Quốc. Trực thăng tấn công thon, rẻ, hợp đánh theo đội hình lớn.',
  'PHL-16 Rocket Artillery': 'Pháo phản lực PHL-16',
  'China. Truck with heavy guided rockets, the longest reach of all artillery. Weak armor.':
    'Trung Quốc. Xe tải mang rocket hạng nặng có điều khiển, bắn xa nhất trong các loại pháo. Giáp yếu.',
  'Sea Dragon Commando': 'Đặc nhiệm Giao Long',
  'China. Marine commandos who fire faster at short range.':
    'Trung Quốc. Đặc nhiệm thủy quân lục chiến, bắn nhanh ở cự ly gần.',
  'United Kingdom. The best protected tank, and a gun that reaches further. Slow.':
    'Anh. Xe tăng bọc giáp tốt nhất, pháo bắn xa hơn. Chậm.',
  'United Kingdom. Nimble interceptor that fires missiles in quick succession. Cannot attack the ground.':
    'Anh. Tiêm kích đánh chặn nhanh nhẹn, bắn tên lửa liên tiếp. Không đánh được mặt đất.',
  'United Kingdom. Small, very fast helicopter with light missiles.': 'Anh. Trực thăng nhỏ, rất nhanh, mang tên lửa nhẹ.',
  'United Kingdom. Armored scout on tracks with a 40 mm cannon.':
    'Anh. Xe trinh sát bọc giáp bánh xích, pháo 40 mm.',
  'SAS Trooper': 'Đặc nhiệm SAS',
  'United Kingdom. Quiet raiders who reach further and see more.': 'Anh. Lính tập kích thầm lặng, bắn xa hơn và nhìn xa hơn.',
  'France. Fast tank with an autoloader. Lighter armor.': 'Pháp. Xe tăng nhanh, nạp đạn tự động. Giáp nhẹ hơn.',
  'France. Does everything: fights aircraft and also attacks ground targets.':
    'Pháp. Đa năng: vừa không chiến vừa đánh mục tiêu mặt đất.',
  'France. Light helicopter that fires from further away.': 'Pháp. Trực thăng nhẹ, bắn từ xa hơn.',
  'CAESAR Howitzer': 'Pháo tự hành CAESAR',
  'France. Gun on a truck: shoots quickly and is gone before the answer comes. No armor.':
    'Pháp. Pháo đặt trên xe tải: bắn nhanh rồi rút trước khi bị phản pháo. Không có giáp.',
  'Foreign Legionnaire': 'Lính Lê dương',
  'France. Hardened volunteers: cheaper than other special forces.':
    'Pháp. Lính tình nguyện dày dạn: rẻ hơn đặc nhiệm nước khác.',
  'Vietnam. Modernized classic: reactive armor, new sights, and cheap enough to attack in numbers.':
    'Việt Nam. Xe tăng kinh điển được hiện đại hóa: giáp phản ứng nổ, kính ngắm mới, đủ rẻ để đánh số đông.',
  'Vietnam. Heavy two-seat fighter: fights aircraft and also strikes ground targets. Large and expensive.':
    'Việt Nam. Tiêm kích hạng nặng hai chỗ: vừa không chiến vừa đánh mặt đất. To và đắt.',
  'Vietnam. Flying tank that also carries four soldiers. Heavy and not very agile.':
    'Việt Nam. "Xe tăng bay" chở thêm được 4 lính. Nặng, kém linh hoạt.',
  'BM-21 Grad': 'Pháo phản lực BM-21 Grad',
  'Vietnam. Forty rockets on a truck: covers a wide area, not precisely. No armor.':
    'Việt Nam. Bốn mươi ống rocket trên xe tải: phủ vùng rộng, không chính xác. Không có giáp.',
  'Dac Cong Sapper': 'Đặc công',
  'Vietnam. Commandos who slip through the defenses; best against infantry and at short range.':
    'Việt Nam. Lính đặc công luồn qua phòng tuyến; mạnh nhất khi đánh bộ binh ở cự ly gần.',
  'Trophy System': 'Hệ thống Trophy',
  'Shoots down incoming rounds for 8 s: 55% less damage taken.': 'Bắn chặn đạn bay tới trong 8 giây: nhận ít hơn 55% sát thương.',
  Supercruise: 'Bay siêu hành trình',
  'Disappears from enemy sight for 8 s and flies 25% faster.': 'Biến mất khỏi tầm nhìn của địch 8 giây và bay nhanh hơn 25%.',
  'Hellfire Salvo': 'Loạt tên lửa Hellfire',
  'Four guided missiles at one target.': 'Bốn tên lửa có điều khiển vào một mục tiêu.',
  'Stealth Bombing Run': 'Ném bom tàng hình',
  'Invisible for 12 s unless an enemy is close. Dropping bombs gives it away for a moment.':
    'Tàng hình 12 giây trừ khi có địch ở gần. Thả bom sẽ lộ vị trí trong chốc lát.',
  'Breach and Clear': 'Đột nhập càn quét',
  'Fires 60% faster and runs 20% faster for 7 s.': 'Bắn nhanh hơn 60% và chạy nhanh hơn 20% trong 7 giây.',
  'Refleks Missile': 'Tên lửa Refleks',
  'One guided missile through the barrel, with a long reach against vehicles and buildings.':
    'Một tên lửa có điều khiển bắn qua nòng pháo, tầm xa, đánh xe và công trình.',
  'Cobra Maneuver': 'Động tác Rắn hổ mang',
  'Shakes off pursuers for 5 s: 70% less damage taken.': 'Cắt đuôi kẻ bám theo trong 5 giây: nhận ít hơn 70% sát thương.',
  'Vikhr Barrage': 'Loạt tên lửa Vikhr',
  'Six supersonic missiles at an area.': 'Sáu tên lửa siêu thanh vào một vùng.',
  'Thermobaric Storm': 'Bão nhiệt áp',
  'Empties the launcher: sixteen rockets set a wide area on fire.': 'Xả hết giàn phóng: mười sáu rocket đốt cháy một vùng rộng.',
  'Iron Will': 'Ý chí thép',
  'Shrugs off wounds for 8 s: 50% less damage taken.': 'Phớt lờ vết thương trong 8 giây: nhận ít hơn 50% sát thương.',
  'Laser Dazzler': 'Laser gây chói',
  'Blinds the crews of vehicles and turrets in a small area for 4 s.': 'Làm lóa kíp lái xe và ụ súng trong vùng nhỏ 4 giây.',
  'Long-range Lock': 'Khóa mục tiêu tầm xa',
  '+3 range for 8 s.': '+3 tầm bắn trong 8 giây.',
  'Swarm Tactics': 'Chiến thuật bầy đàn',
  'Fires 50% faster for 8 s.': 'Bắn nhanh hơn 50% trong 8 giây.',
  'Fire Dragon Missile': 'Tên lửa Hỏa Long',
  'One heavy ballistic missile over a very long distance.': 'Một tên lửa đạn đạo hạng nặng bắn rất xa.',
  'Surprise Assault': 'Đột kích bất ngờ',
  'Invisible for 8 s unless an enemy is close, and 30% faster.': 'Tàng hình 8 giây trừ khi có địch ở gần, và nhanh hơn 30%.',
  'Hull Down': 'Núp thân xe',
  'Digs in for 12 s: half damage and +1.5 range. Moving ends it.': 'Cố thủ 12 giây: nhận nửa sát thương, +1,5 tầm bắn. Di chuyển thì hết tác dụng.',
  'Quick Reaction Alert': 'Báo động khẩn',
  'Flies 40% faster and fires 40% faster for 6 s.': 'Bay nhanh hơn 40% và bắn nhanh hơn 40% trong 6 giây.',
  'Martlet Swarm': 'Bầy tên lửa Martlet',
  'Ten light missiles at an area.': 'Mười tên lửa nhẹ vào một vùng.',
  'Sensor Sweep': 'Quét cảm biến',
  'Shows an area within 12 tiles for 12 s.': 'Soi sáng một vùng trong phạm vi 12 ô trong 12 giây.',
  'Who Dares Wins': 'Dám làm sẽ thắng',
  'Invisible for 15 s unless an enemy is close. Each shot gives the position away for a moment.':
    'Tàng hình 15 giây trừ khi có địch ở gần. Mỗi phát bắn sẽ lộ vị trí trong chốc lát.',
  'Fire on the Move': 'Vừa chạy vừa bắn',
  'Drives 40% faster and loads 30% faster for 7 s.': 'Chạy nhanh hơn 40% và nạp đạn nhanh hơn 30% trong 7 giây.',
  'AASM Hammer Bombs': 'Bom Búa AASM',
  'Drops four guided bombs on a ground target.': 'Thả bốn bom có điều khiển xuống mục tiêu mặt đất.',
  'Pop-up Attack': 'Bật lên tấn công',
  'Hides behind the terrain for 6 s: 40% less damage taken, +1.5 range.':
    'Nấp sau địa hình 6 giây: nhận ít hơn 40% sát thương, +1,5 tầm bắn.',
  'Shoot and Scoot': 'Bắn rồi rút',
  'Leaves its position 80% faster for 6 s.': 'Rời trận địa nhanh hơn 80% trong 6 giây.',
  'Honneur et Fidélité': 'Danh dự và Trung thành',
  'Never gives ground: fires 40% faster and takes 25% less damage for 7 s. Moving ends it.':
    'Không lùi một bước: bắn nhanh hơn 40%, nhận ít hơn 25% sát thương trong 7 giây. Di chuyển thì hết tác dụng.',
  'Mass Assault': 'Tổng tiến công',
  'Drives 35% faster and takes 30% less damage for 7 s.': 'Chạy nhanh hơn 35% và nhận ít hơn 30% sát thương trong 7 giây.',
  'Kh-29 Strike': 'Tên lửa Kh-29',
  'Two heavy guided missiles at one ground target.': 'Hai tên lửa hạng nặng có điều khiển vào một mục tiêu mặt đất.',
  'Strafing Run': 'Bắn quét tầm thấp',
  'Forty-tube Salvo': 'Loạt bắn bốn mươi nòng',
  'All forty rockets rain on a very wide area within seconds.': 'Cả bốn mươi rocket trút xuống một vùng rất rộng trong vài giây.',
  'Shadow Infiltration': 'Luồn sâu bí mật',
  'Invisible for 20 s unless an enemy is close. Each shot gives the position away for a moment.':
    'Tàng hình 20 giây trừ khi có địch ở gần. Mỗi phát bắn sẽ lộ vị trí trong chốc lát.',
  'Aggressive. Early attacks with fast production.': 'Hung hăng. Tấn công sớm, sản xuất nhanh.',
  'Defensive. Strong base and late counter-attacks.': 'Phòng thủ. Căn cứ vững, phản công muộn.',
  'Air force and reconnaissance.': 'Không quân và trinh sát.',
  'Intelligence and fast raids.': 'Tình báo và đánh tập kích nhanh.',
  'Balanced army, large-scale attacks.': 'Quân cân bằng, tấn công quy mô lớn.',

  // ------------------------------------------------------------ map descriptions
  'Randomly generated valley battlefield (seed 1). Mirrored for fairness.':
    'Chiến trường thung lũng tạo ngẫu nhiên (seed 1). Đối xứng để công bằng.',
  'Open desert with rocky ridges and rich ore fields. Tank battles and territorial control.':
    'Sa mạc trống trải với dải đá và mỏ quặng giàu. Đấu xe tăng và tranh giành lãnh thổ.',
  'Dense modern city with narrow streets, parks and industrial ore lots. Infantry and ambushes.':
    'Thành phố hiện đại dày đặc, đường hẹp, công viên và bãi quặng công nghiệp. Bộ binh và phục kích.',
  'Green valley split by a winding river. Three bridges and two shallow fords decide every battle.':
    'Thung lũng xanh bị chia đôi bởi dòng sông uốn lượn. Ba cây cầu và hai chỗ lội quyết định mọi trận đánh.',
  'A walled hill town on a central plateau with rich ore, reachable only through four narrow passes. Hold the passes, take the town.':
    'Thị trấn có tường trên cao nguyên giữa bản đồ, quặng giàu, chỉ vào được qua bốn đèo hẹp. Giữ đèo, chiếm thị trấn.',
  'Frozen plains with pine groves, icy lakes and a rocky ridge. Long sightlines, few chokepoints.':
    'Đồng bằng băng giá với rừng thông, hồ băng và dải đá. Tầm nhìn xa, ít điểm nghẽn.',
  'Thick woods split by trails and clearings. Ambushes everywhere; armies must use the paths.':
    'Rừng rậm bị chia bởi đường mòn và khoảng trống. Phục kích khắp nơi; quân phải đi theo đường.',
  'Island bases joined by narrow sand causeways around a central isle. Aircraft rule; ground armies queue at the crossings.':
    'Căn cứ trên các đảo nối bằng đường đắp cát hẹp quanh đảo giữa. Máy bay làm chủ; quân bộ xếp hàng ở chỗ qua.',
  'An inland sea with a bay at every base. Build a Naval Yard and fight for the water; armies march round the coast.':
    'Biển nội địa có vịnh ăn tới từng căn cứ. Xây Xưởng tàu và tranh quyền kiểm soát mặt nước; quân bộ đi vòng theo bờ biển.',
  'A strait splits north from south. Armies cross only at the two isthmuses; warships and landing craft rule the middle.':
    'Eo biển chia đôi bắc và nam. Quân bộ chỉ qua được ở hai eo đất hai đầu; chiến hạm và tàu đổ bộ làm chủ khoảng giữa.',
  'Factories, rail yards and a canal. Tight streets favour infantry and close-range armor.':
    'Nhà máy, bãi đường sắt và kênh đào. Đường hẹp có lợi cho bộ binh và xe tầm gần.',

  // ------------------------------------------------------------ campaign
  // v0.30: Vietnam
  'Night Raid':
    'Đột kích đêm',
  'Forest Warfare · commandos, no base':
    'Forest Warfare · đặc công, không căn cứ',
  'The Shadow Legion has landed on our coast. Its radar in the forest guides three heavy howitzers that shell our villages every night. Twelve sappers slip through the trees after dark. Silence the radar, blow up the guns, and bring your people home. There are no reinforcements to waste: every soldier counts.':
    'Shadow Legion đã đổ bộ lên bờ biển nước ta. Radar của chúng trong rừng dẫn đường cho ba khẩu lựu pháo nã vào làng mạc mỗi đêm. Mười hai chiến sĩ luồn qua rừng khi trời tối. Diệt radar, phá pháo, rồi đưa anh em về. Không có quân để phí: mỗi người lính đều quý.',
  'The guns are silent. For the first time in weeks the villages sleep through the night, and the Legion knows that the forest is not theirs.':
    'Pháo đã câm. Lần đầu tiên sau nhiều tuần, làng xóm được ngủ trọn đêm, và quân địch hiểu rằng khu rừng này không phải của chúng.',
  'Destroy the enemy radar':
    'Phá radar địch',
  'It stands in the clearing in the middle of the forest. While it works, the guns see you everywhere. Without its Power Plants it is blind too.':
    'Nó nằm ở bãi trống giữa rừng. Khi nó còn chạy, pháo thấy bạn ở mọi nơi. Phá Nhà máy điện thì nó cũng mù.',
  'Blow up the 3 howitzers':
    'Phá 3 khẩu lựu pháo',
  'They stand far apart in the south; the circle marks the nearest one. Without the radar they cannot aim, only their guards can stop you.':
    'Chúng nằm cách xa nhau ở phía nam; vòng tròn chỉ khẩu gần nhất. Mất radar thì pháo không ngắm được, chỉ còn lính gác cản bạn.',
  'Bring at least 4 soldiers to the meeting point':
    'Đưa ít nhất 4 chiến sĩ về điểm hẹn',
  'The marked circle in the south-west of the forest. The hunters are behind you: do not stop to fight.':
    'Vòng tròn đánh dấu ở tây nam khu rừng. Địch đang đuổi phía sau: đừng dừng lại đánh.',
  'Too few soldiers are left to go on':
    'Còn quá ít chiến sĩ để đi tiếp',
  'Commandos in position. The radar is in the clearing ahead: stay together and stay quiet.':
    'Đặc công đã vào vị trí. Radar ở bãi trống phía trước: đi sát nhau và giữ im lặng.',
  'Radar destroyed! Local guerrillas come out of their tunnels and join you. Now the guns.':
    'Đã phá radar! Du kích địa phương lên khỏi địa đạo và nhập đội. Giờ tới mấy khẩu pháo.',
  'They are sending hunters after you. Keep moving!':
    'Địch cho quân truy đuổi. Đi tiếp, đừng dừng!',
  'All guns destroyed. Go to the meeting point in the south-west, the boats are waiting.':
    'Đã phá hết pháo. Về điểm hẹn ở tây nam, thuyền đang chờ.',
  'The Supply Road':
    'Đường tiếp vận',
  'Highland Pass · convoy':
    'Highland Pass · đoàn xe',
  'Our front in the south has fuel for one more day. Five trucks must cross the highlands tonight, and there is only one road: through the hill town the Legion has blocked. Clear the town, keep the trucks behind your tanks and watch the sky. At least three trucks must reach the depot in the south-east.':
    'Mặt trận phía nam chỉ còn đủ nhiên liệu cho một ngày. Đêm nay năm xe tải phải vượt cao nguyên, và chỉ có một con đường: xuyên qua thị trấn trên đồi mà địch đang chặn. Dọn sạch thị trấn, giữ xe tải phía sau xe tăng và canh chừng bầu trời. Ít nhất ba xe phải tới kho ở đông nam.',
  'The trucks roll into the depot with their lights off. The front holds, and the road that nobody could close has done its work again.':
    'Đoàn xe tắt đèn lăn bánh vào kho. Mặt trận đứng vững, và con đường không ai cắt nổi lại làm tròn việc của nó.',
  'Break the roadblock at the Town Square':
    'Phá chốt chặn ở Quảng trường thị trấn',
  'Send the tanks ahead and take the flag in the middle of the town. Leave the trucks behind until the road is free.':
    'Cho xe tăng đi trước và chiếm lá cờ giữa thị trấn. Để xe tải lại phía sau tới khi đường thông.',
  'Bring 3 trucks to the depot':
    'Đưa 3 xe tải tới kho',
  'The marked circle in the south-east. The trucks are unarmed: more ambushes wait along the way.':
    'Vòng tròn đánh dấu ở đông nam. Xe tải không có vũ khí: dọc đường còn nhiều ổ phục kích.',
  'Too many trucks were lost':
    'Mất quá nhiều xe tải',
  'Convoy ready. Tanks first, trucks behind. The Legion holds the town on the hill.':
    'Đoàn xe sẵn sàng. Xe tăng đi trước, xe tải theo sau. Địch giữ thị trấn trên đồi.',
  'A truck has reached the depot.':
    'Một xe tải đã tới kho.',
  'The town is free. Local militia join the convoy.':
    'Thị trấn đã được giải phóng. Dân quân địa phương nhập đoàn.',
  'Helicopters from the east! Keep the Mobile SAMs close to the trucks.':
    'Trực thăng từ hướng đông! Giữ Xe phòng không sát xe tải.',
  'Nights Over the City':
    'Những đêm trên thành phố',
  'Urban Conflict · air defence':
    'Urban Conflict · phòng không',
  'They could not stop us on the ground, so now they come by air. Eight raids are heading for the power stations that keep the city alive. Build your air defences between the raids, light no fires and keep the lights on. If fewer than two Power Plants are left, the city falls silent.':
    'Không chặn được ta dưới đất, giờ chúng tới từ trên trời. Tám đợt không kích đang nhắm vào các nhà máy điện nuôi sống thành phố. Hãy xây phòng không giữa các đợt và giữ cho đèn còn sáng. Nếu còn ít hơn hai Nhà máy điện, thành phố sẽ chìm trong bóng tối.',
  'Morning comes. The streets are full of smoke, but the lamps are burning. The bombers will not return.':
    'Trời sáng. Phố xá mịt mù khói, nhưng đèn vẫn sáng. Máy bay ném bom sẽ không quay lại nữa.',
  'Shoot down 12 aircraft':
    'Bắn rơi 12 máy bay',
  'SAM Sites, Mobile SAMs and jets hit aircraft. Build some on every side of the Power Plants, not all in one place.':
    'Bệ SAM, Xe phòng không và tiêm kích bắn được máy bay. Rải chúng quanh các Nhà máy điện, đừng dồn một chỗ.',
  'Survive all 8 raids':
    'Trụ qua cả 8 đợt không kích',
  'At least 2 Power Plants must stand. Repair between the raids: they come every 50 seconds from the east.':
    'Phải còn ít nhất 2 Nhà máy điện. Tranh thủ sửa giữa các đợt: cứ 50 giây chúng lại tới từ hướng đông.',
  'The city lies in the dark':
    'Thành phố chìm trong bóng tối',
  'The Headquarters has fallen':
    'Sở chỉ huy đã thất thủ',
  'Radar shows aircraft gathering in the east. First raid in one minute!':
    'Radar thấy máy bay tập trung ở hướng đông. Đợt đầu tới sau một phút!',
  'Last raid! Everything they have left is coming.':
    'Đợt cuối! Chúng tung hết những gì còn lại.',
  'Sea Wolf':
    'Sói biển',
  'Strait Crossing · sink the carrier':
    'Strait Crossing · đánh chìm tàu sân bay',
  'The bombers came from a ship: an aircraft carrier with its escorts lies in the strait and supplies the landing force on the south shore. Your yard is ready. Submarines get closest, missiles reach furthest. Sink the carrier, then put troops ashore on the South Shore.':
    'Máy bay ném bom cất cánh từ một con tàu: tàu sân bay cùng đội hộ tống nằm giữa eo biển, tiếp tế cho quân đổ bộ ở bờ nam. Xưởng tàu của bạn đã sẵn sàng. Tàu ngầm áp sát tốt nhất, tên lửa bắn xa nhất. Đánh chìm tàu sân bay, rồi đưa quân lên Bờ Nam.',
  'The carrier goes down in the strait it wanted to rule. Without supplies the landing force retreats into the highlands, to its last stronghold.':
    'Tàu sân bay chìm ngay giữa eo biển mà nó muốn làm chủ. Mất tiếp tế, quân đổ bộ rút lên cao nguyên, về cứ điểm cuối cùng.',
  'Sink the aircraft carrier':
    'Đánh chìm tàu sân bay',
  'It lies in the middle of the strait. Its frigates hunt submarines: attack with several ships at once and build SAM Sites against its jets.':
    'Nó nằm giữa eo biển. Tàu hộ tống của nó săn tàu ngầm: hãy đánh bằng nhiều tàu cùng lúc và xây Bệ SAM chống máy bay của nó.',
  'Load infantry and tanks into a Landing Craft (right-click it), sail across and unload (U), or fly in with helicopters.':
    'Cho bộ binh và xe tăng lên Tàu đổ bộ (chuột phải vào tàu), chạy qua eo rồi thả quân (U), hoặc đưa quân bằng trực thăng.',
  'The carrier is in the middle of the strait. Two of our submarines are waiting in the bay.':
    'Tàu sân bay ở giữa eo biển. Hai tàu ngầm của ta đang chờ trong vịnh.',
  'The carrier is sinking! Now take the South Shore.':
    'Tàu sân bay đang chìm! Giờ hãy chiếm Bờ Nam.',
  'The Valley':
    'Thung lũng',
  'Highland Pass · final battle':
    'Highland Pass · trận cuối',
  'The last of the Legion has dug in inside the walled town and trusts its airlift: every two minutes a transport drops fresh troops, as long as the airfield works. Your allies come from the south-east, you from the north-west. Ring the valley, cut the airlift, then take the Headquarters. This is where it ends.':
    'Tàn quân địch cố thủ trong thị trấn có tường bao và trông cả vào cầu hàng không: cứ hai phút một máy bay vận tải lại thả thêm quân, chừng nào sân bay còn chạy. Quân bạn đánh từ đông nam, bạn từ tây bắc. Vây chặt thung lũng, cắt cầu hàng không, rồi chiếm Sở chỉ huy. Mọi chuyện sẽ kết thúc ở đây.',
  'The flag goes up over the bunker. The valley is quiet; the soldiers sit down where they stand and laugh. The country is free, and the road home is open.':
    'Lá cờ tung bay trên nóc hầm. Thung lũng lặng im; những người lính ngồi bệt xuống ngay chỗ mình đứng và cười. Đất nước tự do, đường về nhà đã mở.',
  'Destroy the airfield':
    'Phá sân bay',
  'It lies in the north-west of the town. Artillery on the edge of the valley reaches it; as long as it stands, paratroopers keep coming.':
    'Nó nằm ở tây bắc thị trấn. Pháo đặt ở rìa thung lũng bắn tới được; còn sân bay là lính dù còn tới.',
  'Take the enemy Headquarters':
    'Chiếm Sở chỉ huy địch',
  'In the south of the town. Destroy it, or capture it with an Engineer.':
    'Ở phía nam thị trấn. Phá nó, hoặc chiếm bằng Kỹ sư.',
  'The town is surrounded. Cut the airlift first: their airfield is in the north-west of the town.':
    'Thị trấn đã bị vây. Cắt cầu hàng không trước: sân bay của chúng ở tây bắc thị trấn.',
  'The airfield is burning. No more reinforcements for them. Forward to the Headquarters!':
    'Sân bay đang cháy. Chúng hết viện binh rồi. Tiến về Sở chỉ huy!',
  'A transport drops paratroopers over the town. The airfield must go!':
    'Máy bay vận tải thả lính dù xuống thị trấn. Phải phá sân bay!',
  'Boot Camp': 'Trại huấn luyện',
  Tidewater: 'Thủy triều',
  // v0.17: missions 6 and 7
  'Iron Convoy': 'Đoàn xe thép',
  'Snowfield · night escort': 'Snowfield · hộ tống ban đêm',
  'A blizzard covers our advance. We have no base here: only a Mobile Command Vehicle and its escort. Bring the MCV to the Frozen Crossroads in the middle of the snowfield, deploy it into a forward base and hold it for five minutes while the Iron Guard counter-attacks. Expect an ambush on the way. Then crush them.':
    'Bão tuyết che cho cuộc tiến quân. Ở đây ta không có căn cứ: chỉ có một Xe chỉ huy cơ động (MCV) và đoàn hộ tống. Đưa MCV tới Ngã tư Băng giá giữa cánh đồng tuyết, triển khai thành căn cứ tiền tuyến và giữ nó trong năm phút khi Iron Guard phản công. Coi chừng phục kích trên đường. Sau đó hãy đè bẹp chúng.',
  'Escort the MCV to the Frozen Crossroads': 'Hộ tống MCV tới Ngã tư Băng giá',
  'Move the convoy together: tanks in front. The crossroads is the flag in the middle of the map.':
    'Di chuyển cả đoàn cùng nhau: xe tăng đi trước. Ngã tư là lá cờ ở giữa bản đồ.',
  'Deploy the forward base': 'Triển khai căn cứ tiền tuyến',
  'Select the MCV at the crossroads and press U (Deploy). It unfolds into a Headquarters.':
    'Chọn MCV ở ngã tư và nhấn U (Triển khai). Xe sẽ mở ra thành Sở chỉ huy.',
  'Hold the forward base for 5 minutes': 'Giữ căn cứ tiền tuyến trong 5 phút',
  'Build Power Plants, Barracks and turrets around the new Headquarters. If it falls, the clock restarts.':
    'Xây Nhà máy điện, Doanh trại và trụ phòng thủ quanh Sở chỉ huy mới. Nếu căn cứ bị phá, đồng hồ tính lại từ đầu.',
  'Destroy the Iron Guard': 'Tiêu diệt Iron Guard',
  'Annihilation: every enemy building and unit must fall. Tanks and artillery break their defenses.':
    'Tiêu diệt: mọi công trình và unit địch phải bị phá hủy. Xe tăng và pháo binh phá vỡ tuyến phòng thủ của chúng.',
  'Shadow Front': 'Mặt trận Bóng tối',
  'Forest Warfare · final battle, 2 vs 2': 'Forest Warfare · trận cuối, 2 đấu 2',
  'This is the last front. The Shadow Legion and the Black Sun have joined forces, and their commanders learn: they read how you fight and change their plans. Fight beside the Northern Wing, take every strategic point in the forest and destroy both enemy Headquarters. Vary your tactics — they will see a pattern.':
    'Đây là mặt trận cuối cùng. Shadow Legion và Black Sun đã liên minh, và các chỉ huy của chúng biết học hỏi: chúng đọc cách bạn đánh và đổi kế hoạch. Chiến đấu cùng Northern Wing, chiếm mọi điểm chiến lược trong rừng và phá hủy cả hai Sở chỉ huy địch. Hãy thay đổi chiến thuật — chúng sẽ nhận ra lối mòn.',
  'The forest points give income and vision. Your ally helps; hold them together.':
    'Các điểm trong rừng cho thu nhập và tầm nhìn. Đồng minh sẽ hỗ trợ; hãy cùng nhau giữ chúng.',
  'Strait Crossing · naval assault': 'Strait Crossing · tấn công đường biển',
  'The enemy holds the south shore of the strait and its fleet rules the water. The isthmuses are heavily watched, so this time we go by sea. Build a Naval Yard, win the strait, put troops ashore on the South Shore with Landing Craft and finish the enemy. Beware of submarines: only Patrol Boats can find them.':
    'Địch giữ bờ nam eo biển và hạm đội của chúng làm chủ mặt nước. Hai eo đất bị canh gác gắt, nên lần này ta đi đường biển. Xây Xưởng tàu, giành quyền kiểm soát eo biển, dùng Tàu đổ bộ đưa quân lên Bờ Nam rồi tiêu diệt địch. Cẩn thận tàu ngầm: chỉ Tàu tuần tra mới phát hiện được chúng.',
  'Build a Naval Yard': 'Xây Xưởng tàu',
  'Requires a War Factory. It must touch the water: build it on the shore of your bay.':
    'Cần Nhà máy chiến xa. Xưởng phải sát nước: xây trên bờ vịnh nhà.',
  'Sink 3 enemy ships': 'Đánh chìm 3 tàu địch',
  'Destroyers outgun Patrol Boats; Submarines sink Destroyers; Patrol Boats hunt Submarines.':
    'Khu trục áp đảo Tàu tuần tra; Tàu ngầm đánh chìm Khu trục; Tàu tuần tra săn Tàu ngầm.',
  'Capture the South Shore': 'Chiếm Bờ Nam',
  'Load infantry and tanks into a Landing Craft (right-click it), sail across and unload (U) at the beach.':
    'Cho bộ binh và xe tăng lên Tàu đổ bộ (chuột phải vào tàu), vượt eo biển và thả quân (U) ở bãi biển.',
  'Desert Storm · training': 'Desert Storm · huấn luyện',
  'Welcome to the front, Commander. Learn to move troops, build a base, train an army and take ground. An undefended enemy outpost sits in the far corner. Destroy it to finish your training.':
    'Chào mừng tới mặt trận, Chỉ huy. Hãy học cách điều quân, xây căn cứ, huấn luyện quân đội và chiếm đất. Một tiền đồn địch không phòng bị nằm ở góc xa. Phá hủy nó để hoàn thành khóa huấn luyện.',
  'Select your soldiers': 'Chọn binh lính',
  'Left-drag a box around your starting units (or press Q to select your whole army).':
    'Kéo chuột trái quanh các unit ban đầu (hoặc nhấn Q để chọn toàn quân).',
  'Move out': 'Xuất phát',
  'With units selected, right-click on open ground to move them there.': 'Khi đang chọn unit, chuột phải lên đất trống để đưa chúng tới đó.',
  'Build a Power Plant': 'Xây Nhà máy điện',
  'Click Power Plant in the console on the right (first tab), then click near your HQ. Every building needs power.':
    'Bấm Nhà máy điện trong bảng điều khiển bên phải (thẻ đầu tiên), rồi bấm gần Sở chỉ huy. Mọi công trình đều cần điện.',
  'Build a Resource Extractor': 'Xây Máy khai thác',
  'Place a Resource Extractor right next to the dark ore field near your base. It earns credits until the ore runs out.':
    'Đặt Máy khai thác sát mỏ quặng gần căn cứ. Nó kiếm tiền cho tới khi hết quặng.',
  'Build Barracks': 'Xây Doanh trại',
  'Barracks train infantry. Build one near your HQ.': 'Doanh trại huấn luyện bộ binh. Xây một cái gần Sở chỉ huy.',
  'Train 3 units': 'Huấn luyện 3 unit',
  'Select the Barracks and click Rifleman or AT Soldier three times. Right-click the map to set a rally point.':
    'Chọn Doanh trại và bấm Lính súng trường hoặc Lính chống tăng ba lần. Chuột phải lên bản đồ để đặt điểm tập kết.',
  'Capture a strategic point': 'Chiếm một điểm chiến lược',
  'Move ground units into a flag circle and keep them there. Each point gives +6 credits/s and vision.':
    'Đưa quân mặt đất vào vòng tròn có cờ và giữ ở đó. Mỗi điểm cho +6 tiền / giây và tầm nhìn.',
  'Destroy the enemy outpost': 'Phá hủy tiền đồn địch',
  'The outpost is in the far corner. Build a War Factory for tanks (strong against buildings), press Q, then right-click the enemy HQ.':
    'Tiền đồn ở góc xa. Xây Nhà máy chiến xa để có xe tăng (mạnh với công trình), nhấn Q, rồi chuột phải vào Sở chỉ huy địch.',
  'Hold the River': 'Giữ dòng sông',
  'River Crossing · defence': 'River Crossing · phòng thủ',
  'Hostile columns are converging on the valley and the bridges are the only fast way across the river. Fortify, take the Central Bridge and hold out until the attack breaks: six waves are expected.':
    'Các đoàn quân địch đang hội tụ về thung lũng và những cây cầu là đường nhanh duy nhất qua sông. Hãy gia cố, chiếm Cầu giữa và trụ vững cho tới khi cuộc tấn công tan rã: dự kiến có sáu đợt.',
  'Build a Defense Turret': 'Xây Tháp pháo phòng thủ',
  'Requires a Barracks. Place turrets toward the river crossings.': 'Cần Doanh trại. Đặt tháp pháo hướng về các chỗ qua sông.',
  'Capture the Central Bridge': 'Chiếm Cầu giữa',
  'Move ground units into the flag circle in the middle of the river.': 'Đưa quân mặt đất vào vòng cờ ở giữa sông.',
  'Repel all 6 waves': 'Đẩy lùi cả 6 đợt',
  'Waves are announced 20 s ahead. Press Space to look at the entry point.':
    'Mỗi đợt được báo trước 20 giây. Nhấn Space để xem nơi địch tiến vào.',
  'Iron Fist': 'Nắm đấm thép',
  'Urban Conflict · 2 vs 2 assault': 'Urban Conflict · tấn công 2 đấu 2',
  'Two enemy commanders hold the city. An allied AI commander fights at your side. Intelligence reports that the Desert Hawks rely on attack helicopters: tanks cannot shoot them down, so build SAM Sites and AT Soldiers. Upgrade your firepower and destroy both enemy Headquarters.':
    'Hai chỉ huy địch đang giữ thành phố. Một chỉ huy máy đồng minh chiến đấu cùng bạn. Tình báo cho biết Diều hâu Sa mạc dựa vào trực thăng tấn công: xe tăng không bắn hạ được chúng, hãy xây SAM và Lính chống tăng. Nâng cấp hỏa lực và phá hủy cả hai Sở chỉ huy địch.',
  'Build a War Factory': 'Xây Nhà máy chiến xa',
  'Tanks are strong against buildings. The War Factory requires Barracks.': 'Xe tăng mạnh với công trình. Nhà máy chiến xa cần Doanh trại.',
  'Build a SAM Site': 'Xây bệ SAM',
  'SAM Sites shoot down helicopters and drones. AT Soldiers can also hit aircraft.':
    'SAM bắn hạ trực thăng và drone. Lính chống tăng cũng bắn được máy bay.',
  'Research Improved Munitions': 'Nghiên cứu Đạn dược cải tiến',
  'Build a Research Center, select it and research Improved Munitions (+15% damage).':
    'Xây Trung tâm nghiên cứu, chọn nó và nghiên cứu Đạn dược cải tiến (+15% sát thương).',
  'Destroy both enemy Headquarters': 'Phá hủy cả hai Sở chỉ huy địch',
  'Decapitation: a commander is eliminated when its HQ falls.': 'Chặt đầu: chỉ huy bị loại khi Sở chỉ huy bị phá.',
  'Highland Siege': 'Vây hãm cao nguyên',
  'Highland Pass · 1 vs 1 territory': 'Highland Pass · tranh lãnh thổ 1 đấu 1',
  'A walled hill town controls the only rich ore in the highlands, and its four passes are the only way in. A seasoned enemy commander wants it too. Take the town, hold every strategic point at once, then crush the enemy.':
    'Một thị trấn có tường kiểm soát mỏ quặng giàu duy nhất trên cao nguyên, và bốn con đèo là lối vào duy nhất. Một chỉ huy địch dày dạn cũng muốn chiếm nó. Hãy chiếm thị trấn, giữ mọi điểm chiến lược cùng lúc, rồi đè bẹp kẻ địch.',
  'Capture the Town Square': 'Chiếm Quảng trường thị trấn',
  'Enter the plateau through a pass and hold the flag in the middle of the town.': 'Vào cao nguyên qua một con đèo và giữ cờ ở giữa thị trấn.',
  'Hold all 3 strategic points at once': 'Giữ cả 3 điểm chiến lược cùng lúc',
  'North Pass, Town Square and South Pass. Each point gives +6 credits/s.': 'Đèo Bắc, Quảng trường và Đèo Nam. Mỗi điểm cho +6 tiền / giây.',
  'Destroy all enemy forces': 'Tiêu diệt toàn bộ lực lượng địch',
  'Annihilation: every enemy building and unit must fall.': 'Tiêu diệt: mọi công trình và unit địch phải bị phá hủy.',

  // ------------------------------------------------------------ achievements, challenges, titles
  'First Blood': 'Giọt máu đầu',
  'Destroy your first enemy.': 'Tiêu diệt kẻ địch đầu tiên.',
  'First Victory': 'Chiến thắng đầu tiên',
  'Win a match.': 'Thắng một trận.',
  'Veteran Commander': 'Chỉ huy kỳ cựu',
  'Win 10 matches.': 'Thắng 10 trận.',
  'Hard Target': 'Mục tiêu khó',
  'Win against a Hard AI.': 'Thắng máy độ khó Khó.',
  'Beyond Insane': 'Vượt cực khó',
  'Win against an Insane AI.': 'Thắng máy độ khó Cực khó.',
  Blitzkrieg: 'Chiến tranh chớp nhoáng',
  'Win a skirmish in under 10 minutes.': 'Thắng một trận đấu trong dưới 10 phút.',
  'Last Stand': 'Trận chiến cuối cùng',
  'Survive 10 or more Survival waves.': 'Sống sót qua 10 đợt Sinh tồn trở lên.',
  Dominator: 'Kẻ thống trị',
  'Win a Domination match.': 'Thắng một trận Chiếm đóng.',
  Explorer: 'Nhà thám hiểm',
  'Win on a random map.': 'Thắng trên bản đồ ngẫu nhiên.',
  'Hero of the Front': 'Anh hùng mặt trận',
  'Promote a unit to Heroic rank.': 'Thăng một unit lên cấp Anh hùng.',
  Centurion: 'Bách phu trưởng',
  'Destroy 100 enemies in total.': 'Tiêu diệt tổng cộng 100 kẻ địch.',
  'Campaign Complete': 'Hoàn thành chiến dịch',
  'Complete every campaign mission.': 'Hoàn thành mọi nhiệm vụ chiến dịch.',
  'Master of Arms': 'Bậc thầy binh khí',
  'Win with five different factions or nations.': 'Thắng với năm phe hoặc quốc gia khác nhau.',
  'Win a match': 'Thắng 1 trận',
  'Destroy 30 enemies': 'Tiêu diệt 30 địch',
  'Build 25 units': 'Sản xuất 25 unit',
  'Play 20 minutes': 'Chơi 20 phút',
  'Win a Domination or Capture the Flag match': 'Thắng 1 trận Chiếm đóng hoặc Cướp cờ',
  'Survive 5 Survival waves': 'Sống sót 5 đợt Sinh tồn',
  'Win 5 matches': 'Thắng 5 trận',
  'Destroy 300 enemies': 'Tiêu diệt 300 địch',
  'Beat a Hard or Insane AI': 'Thắng máy Khó hoặc Cực khó',
  'Play 2 hours': 'Chơi 2 giờ',
  'Win with 3 different factions': 'Thắng với 3 phe khác nhau',
  Recruit: 'Tân binh',
  Default: 'Mặc định',
  Lieutenant: 'Trung úy',
  'Reach level 5': 'Đạt cấp 5',
  Captain: 'Đại úy',
  'Reach level 10': 'Đạt cấp 10',
  Major: 'Thiếu tá',
  'Reach level 20': 'Đạt cấp 20',
  Colonel: 'Đại tá',
  'Reach level 35': 'Đạt cấp 35',
  General: 'Đại tướng',
  'Reach level 50': 'Đạt cấp 50',
  'Achievement: Hero of the Front': 'Thành tích: Anh hùng mặt trận',
  Survivor: 'Người sống sót',
  'Achievement: Last Stand': 'Thành tích: Trận chiến cuối cùng',
  Strategist: 'Nhà chiến lược',
  'Achievement: Campaign Complete': 'Thành tích: Hoàn thành chiến dịch',
  Warmaster: 'Chiến tướng',
  'Achievement: Master of Arms': 'Thành tích: Bậc thầy binh khí',
  Specialist: 'Chuyên gia',
  'Faction mastery 5': 'Thành thạo phe cấp 5',
  Grandmaster: 'Đại kiện tướng',
  'Faction mastery 10': 'Thành thạo phe cấp 10',
  'Weapons Expert': 'Chuyên gia vũ khí',
  'Unit mastery 5': 'Thành thạo unit cấp 5',
};
