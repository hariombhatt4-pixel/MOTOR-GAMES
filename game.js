class Vehicle {
    constructor(isPlayer, x, y, teamOrBrand) {
        this.isPlayer = isPlayer;
        this.x = x;
        this.y = y;
        this.team = teamOrBrand;
        this.health = 100;
        this.baseMaxSpeed = 8; 
        this.lap = 1;
        this.hasPitted = false;
        this.isPitting = false;
    }

    // Health strictly scaling the speed
    get currentMaxSpeed() {
        // Lower health explicitly cuts your speed capacity in half at worst
        let healthFactor = 0.5 + (this.health / 100) * 0.5; 
        return this.baseMaxSpeed * healthFactor;
    }

    update() {
        if (this.isPitting) return; // Freeze movement during pit repairs

        // Smart AI Logic for the 10 competitors
        if (!this.isPlayer) {
            this.handleSmartAI();
        }

        // Random 5% chance of going out of track per checkpoint/lap interval
        if (Math.random() < 0.0005) { // Adjusted lower for frame-by-frame loop
            this.triggerTrackOut();
        }
    }

    triggerTrackOut() {
        this.health = 5; // Instantly drops health to 5%
        // Temporarily slow down to simulate getting stuck in gravel
    }
    
    completeLap() {
        this.lap++;
        this.health -= 5; // Gradual 5% loss per lap
        if (this.health < 0) this.health = 0;
    }
}
