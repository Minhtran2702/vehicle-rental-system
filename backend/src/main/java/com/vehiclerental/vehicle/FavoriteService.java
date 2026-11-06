package com.vehiclerental.vehicle;

import com.vehiclerental.common.AppException;
import com.vehiclerental.common.SecurityUtils;
import com.vehiclerental.entity.Favorite;
import com.vehiclerental.entity.Vehicle;
import com.vehiclerental.repository.FavoriteRepository;
import com.vehiclerental.repository.VehicleRepository;
import com.vehiclerental.vehicle.dto.PublicVehicleDtos.Card;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** CV69: xe yêu thích của người dùng đang đăng nhập. */
@Service
public class FavoriteService {

    private final FavoriteRepository favorites;
    private final VehicleRepository vehicles;
    private final VehicleSearchService search;

    public FavoriteService(FavoriteRepository favorites, VehicleRepository vehicles, VehicleSearchService search) {
        this.favorites = favorites;
        this.vehicles = vehicles;
        this.search = search;
    }

    /** Danh sách xe yêu thích, thêm sau hiện trước. Xe đã bị ẩn / ngừng cho thuê thì không hiện. */
    @Transactional(readOnly = true)
    public List<Card> list() {
        UUID me = SecurityUtils.current().id();
        return favorites.findByUserIdOrderByCreatedAtDesc(me).stream()
                .map(f -> vehicles.findById(f.getVehicleId()).orElse(null))
                .filter(v -> v != null && "ACTIVE".equals(v.getStatus()))
                .map(search::toCard)
                .toList();
    }

    /** Chỉ mã xe, để trang danh sách tô sẵn trái tim. */
    @Transactional(readOnly = true)
    public List<UUID> ids() {
        return favorites.findByUserIdOrderByCreatedAtDesc(SecurityUtils.current().id()).stream().map(Favorite::getVehicleId).toList();
    }

    /** Thêm vào yêu thích. Đã có rồi thì không làm gì (gọi lại vẫn an toàn). */
    @Transactional
    public void add(UUID vehicleId) {
        UUID me = SecurityUtils.current().id();
        Vehicle v = vehicles.findById(vehicleId).orElseThrow(() -> AppException.notFound("Không tìm thấy xe"));
        if ("INACTIVE".equals(v.getStatus()) || "HIDDEN".equals(v.getStatus())) throw AppException.notFound("Không tìm thấy xe");
        if (favorites.findByUserIdAndVehicleId(me, vehicleId).isPresent()) return;
        Favorite f = new Favorite();
        f.setUserId(me);
        f.setVehicleId(vehicleId);
        favorites.save(f);
    }

    /** Bỏ khỏi yêu thích. Chưa có trong danh sách thì không làm gì. */
    @Transactional
    public void remove(UUID vehicleId) {
        UUID me = SecurityUtils.current().id();
        favorites.findByUserIdAndVehicleId(me, vehicleId).ifPresent(favorites::delete);
    }
}
